import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useAudioPlayer, useAudioStream, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio'
import { Screen, ScreenHeader, EmptyState, SearchField } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { usePlayer } from '@/contexts/PlayerContext'
import { useQuranStore } from '@/store/quran'
import { useAyahAudio } from '@/store/ayahAudio'
import { ensureAyah } from '@/services/ayahAudio'
import { useApi } from '@/hooks/useApi'
import { SURAH_NAMES } from '@/api'
import { normalizeAr } from '@/data'
import { useMemorize } from '@/store/memorize'
import { getQuranSurah, toArabicNum } from '@/quranApi'
import { forDisplay } from '@/quranDisplay'
import { checkRecitation, wordsOf, type CheckResult, type ExpectedWord } from '@/recitationCheck'
import {
  MODEL_MB, cancelModelDownload, downloadModel, modelPath, useRecitationModel,
} from '@/services/recitationModel'
import { hear, listenerAvailable, releaseListener, toModelRate, warmUp, type Listening } from '@/services/recitationListener'

/** Long enough for a long surah; past it the recording stops by itself. */
const MAX_SECONDS = 10 * 60
/** Past this many ayat it is worth saying that shorter runs are checked better and sooner. */
const LONG_PASSAGE = 30

type Phase = 'idle' | 'recording' | 'hearing' | 'done'

/**
 * Reciting a passage from memory, and hearing back which words went wrong.
 *
 * Opened from a section of the memorization map. The passage is hidden; the
 * reader recites, taps «خلّصت», and the recording is turned into words on the
 * phone and lined up against the mushaf: each word right, to be checked
 * («راجع»), skipped, or not reached yet. Only the words are judged — see
 * `@/recitationCheck` for why the vowels and tajweed are not.
 */
export default function ReciteScreen() {
  const { surah: s, from: f, to: t } = useLocalSearchParams<{ surah?: string; from?: string; to?: string }>()
  // Opened from «تسميع» over the surah list, no surah is given: it is chosen here first.
  const [picked, setPicked] = useState<number | null>(null)
  const surah = Number(s) || picked
  if (!surah) return <SurahChooser onPick={setPicked} />
  return <ReciteSession key={surah} surah={surah} from={Number(f) || 1} to={Number(t) || null} />
}

function ReciteSession({ surah, from: fromParam, to: toParam }: { surah: number; from: number; to: number | null }) {
  const { colors, typography, radius } = useTokens()
  const fontSize = useQuranStore((st) => st.fontSize)
  const player = usePlayer()

  const { data, loading, error } = useApi(() => getQuranSurah(surah), [surah])
  const last = data?.ayahs.length ?? 0
  // The range: as it was opened (one ayah, a section, the whole surah), and the reader's to change.
  const [range, setRange] = useState<{ from: number; to: number | null }>({ from: fromParam, to: toParam })
  const from = last ? Math.min(Math.max(1, range.from), last) : Math.max(1, range.from)
  const to = last ? Math.min(Math.max(from, range.to ?? last), last) : Math.max(from, range.to ?? from)

  /** The passage, word by word, as the mushaf writes it. */
  const expected = useMemo<ExpectedWord[]>(() => {
    if (!data) return []
    return data.ayahs
      .filter((a) => a.numberInSurah >= from && a.numberInSurah <= to)
      .flatMap((a) => wordsOf(forDisplay(a.text)).map((text) => ({ text, ayah: a.numberInSurah })))
  }, [data, from, to])

  const model = useRecitationModel()
  const ready = !!model.saved && !!modelPath()
  const available = useMemo(listenerAvailable, [])

  const [phase, setPhase] = useState<Phase>('idle')
  const [seconds, setSeconds] = useState(0)
  const [hearPct, setHearPct] = useState(0)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [peek, setPeek] = useState(false)

  // The microphone, at the model's own rate where the phone allows it. Each
  // buffer is brought to 16 kHz as it arrives, so ten minutes of a surah is
  // held at a third of what the phone may deliver.
  const chunks = useRef<Float32Array[]>([])
  const { stream } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: 'float32',
    onBuffer: (b) => {
      chunks.current.push(toModelRate(new Float32Array(b.data.slice(0)), b.sampleRate, b.channels))
    },
  })
  const listening = useRef<Listening | null>(null)

  // The model loads while the reader gets ready, not after they finish.
  useEffect(() => { if (ready) warmUp() }, [ready])
  useEffect(() => () => {
    try { stream.stop() } catch { /* not started */ }
    listening.current?.stop()
    void releaseListener()
    void setAudioModeAsync({ allowsRecording: false }).catch(() => {})
  }, [stream])

  // The clock while recording, and the stop at the limit.
  useEffect(() => {
    if (phase !== 'recording') return
    const started = Date.now()
    const timer = setInterval(() => {
      const sec = Math.floor((Date.now() - started) / 1000)
      setSeconds(sec)
      if (sec >= MAX_SECONDS) void finish()
    }, 500)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const start = async () => {
    const perm = await requestRecordingPermissionsAsync()
    if (!perm.granted) {
      showAlert('محتاجين المايك', 'اسمح للتطبيق يستخدم المايك من الإعدادات عشان يسمعك.')
      return
    }
    // Nothing else playing over the reader's voice.
    if (player.playing) player.toggle()
    await setAudioModeAsync({ allowsRecording: true }).catch(() => {})
    chunks.current = []
    setResult(null)
    setSeconds(0)
    setPeek(false)
    try {
      await stream.start()
      setPhase('recording')
    } catch {
      showAlert('المايك مش شغال', 'جرّب تاني، ولو استمرت قفل التطبيق وافتحه.')
    }
  }

  const finish = async () => {
    try { stream.stop() } catch { /* already stopped */ }
    void setAudioModeAsync({ allowsRecording: false }).catch(() => {})
    const total = chunks.current.reduce((n, c) => n + c.length, 0)
    const all = new Float32Array(total)
    let at = 0
    for (const c of chunks.current) { all.set(c, at); at += c.length }
    chunks.current = []
    const samples = all
    if (samples.length < 16000) {
      setPhase('idle')
      showAlert('ما سمعتش حاجة', 'اضغط على المايك وسمّع، وبعدين اضغط «خلّصت».')
      return
    }
    setPhase('hearing')
    setHearPct(0)
    const job = hear(samples, (p) => setHearPct(p))
    listening.current = job
    try {
      const text = await job.promise
      setResult(checkRecitation(expected, text))
      setPhase('done')
    } catch {
      setPhase('idle')
      showAlert('ما قدرتش أسمع التسجيل', 'جرّب تسمّع تاني.')
    } finally {
      listening.current = null
    }
  }

  // «اسمع الصح»: the ayah in the reader's mushaf voice.
  const voice = useAyahAudio((st) => st.voice)
  const sample = useAudioPlayer(null)
  const playAyah = async (ayah: number) => {
    try {
      const uri = await ensureAyah(voice, surah, ayah)
      sample.replace({ uri })
      sample.play()
    } catch {
      showAlert('ما قدرتش أشغّل الآية', 'اتأكد من النت، أو حمّل صوت المصحف من الإعدادات.')
    }
  }

  const title = `تسميع ${SURAH_NAMES[surah] ?? ''}`
  const subtitle = from === to
    ? `الآية ${toArabicNum(from)}`
    : `الآيات ${toArabicNum(from)}–${toArabicNum(to)}`

  if (!available) {
    return (
      <Screen>
        <ScreenHeader title={title} subtitle={subtitle} />
        <EmptyState
          icon="mic"
          title="التسميع محتاج تحديث التطبيق"
          hint="النسخة اللي عندك لسه ما فيهاش الجزء اللي بيسمعك. حدّث التطبيق من المتجر."
        />
      </Screen>
    )
  }

  if (!ready) {
    const busy = model.progress != null
    const pct = model.progress != null && model.progress >= 0 ? Math.round(model.progress * 100) : null
    return (
      <Screen>
        <ScreenHeader title={title} subtitle={subtitle} />
        <View style={st.center}>
          <EmptyState
            icon="mic"
            title="حمّل اللي بيسمعك مرة واحدة"
            hint={`حوالي ${toArabicNum(MODEL_MB)} ميجا بالنت مرة واحدة، وبعد كده التسميع يشتغل من غير نت، وصوتك ما بيطلعش برّه الموبايل.`}
          />
          {model.error ? <Text style={[st.note, { color: colors.error }]}>{model.error}</Text> : null}
          <Button
            label={busy ? (pct != null ? `${toArabicNum(pct)}٪ · اضغط للإلغاء` : 'بيبدأ…') : 'حمّل'}
            icon={busy ? undefined : 'download'}
            primary={!busy}
            onPress={busy ? cancelModelDownload : () => { void downloadModel() }}
          />
        </View>
      </Screen>
    )
  }

  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} />
      <ScrollView contentContainerStyle={st.body} showsVerticalScrollIndicator={false}>
        {loading ? <ActivityIndicator color={colors.primary} style={st.spin} /> : null}
        {error ? (
          <EmptyState icon="offline" title="ما قدرتش أفتح السورة" hint="اتأكد من النت، أو حمّل المصحف للقراءة من غير إنترنت." />
        ) : null}

        {/* Which ayat: set before reciting, and again before reciting anew. */}
        {(phase === 'idle' || phase === 'done') && last ? (
          <RangePicker
            from={from}
            to={to}
            last={last}
            onChange={(next) => { setRange(next); setResult(null); setPhase('idle') }}
          />
        ) : null}
        {phase === 'idle' && to - from + 1 > LONG_PASSAGE ? (
          <Text style={[st.note, { color: colors.textSecondary }]}>
            المقاطع القصيرة بتتراجع أدق وأسرع. لو هتسمّع كتير، قسّمها.
          </Text>
        ) : null}

        {/* The summary, once heard. */}
        {phase === 'done' && result ? <Summary result={result} total={expected.length} /> : null}

        {/* The passage: hidden while reciting, judged after. */}
        {expected.length ? (
          <View style={[st.paper, { backgroundColor: colors.quranPaper, borderColor: colors.quranPaperBorder, borderRadius: radius.lg }]}>
            {phase === 'done' && result ? (
              <Judged
                expected={expected}
                result={result}
                fontSize={fontSize}
                onListen={playAyah}
              />
            ) : peek ? (
              <Text style={[st.verse, { fontSize, lineHeight: fontSize * 2, color: colors.quranText, fontFamily: typography.arabicQuran }]}>
                {expected.map((w) => w.text).join(' ')}
              </Text>
            ) : (
              <Text style={[st.hidden, { color: colors.textSecondary }]}>
                {`النص مستخبي. سمّع ${subtitle} من حفظك.`}
              </Text>
            )}
          </View>
        ) : null}

        {phase === 'idle' || phase === 'done' ? (
          <Button
            label={peek ? 'خبّي النص' : 'بص على النص'}
            icon={peek ? 'eyeOff' : 'read'}
            onPress={() => setPeek((v) => !v)}
            quiet
          />
        ) : null}
      </ScrollView>

      {/* The one control: start, finish, or wait while it listens back. */}
      <View style={st.dock}>
        {phase === 'recording' ? (
          <Text style={[st.clock, { color: colors.error }]}>
            {`● ${toArabicNum(Math.floor(seconds / 60))}:${toArabicNum(Math.floor((seconds % 60) / 10))}${toArabicNum(seconds % 10)}`}
          </Text>
        ) : phase === 'hearing' ? (
          <Text style={[st.clock, { color: colors.textSecondary }]}>
            {`بيراجع تسميعك… ${toArabicNum(Math.round(hearPct))}٪`}
          </Text>
        ) : null}
        <PressableScale
          onPress={phase === 'recording' ? () => { void finish() } : phase === 'hearing' ? undefined : () => { void start() }}
          haptic="Medium"
          scaleTo={0.92}
          accessibilityLabel={phase === 'recording' ? 'خلّصت التسميع' : phase === 'hearing' ? 'بيراجع' : 'ابدأ التسميع'}
        >
          <View
            style={[
              st.mic,
              {
                backgroundColor: phase === 'recording' ? colors.error : colors.primary,
                opacity: phase === 'hearing' ? 0.5 : 1,
              },
            ]}
          >
            {phase === 'hearing'
              ? <ActivityIndicator color={colors.textOnPrimary} />
              : <Icon name={phase === 'recording' ? 'check' : 'mic'} size={30} color={colors.textOnPrimary} />}
          </View>
        </PressableScale>
        <Text style={[st.micLabel, { color: colors.textSecondary }]}>
          {phase === 'recording' ? 'خلّصت' : phase === 'done' ? 'سمّع تاني' : phase === 'hearing' ? '' : 'ابدأ التسميع'}
        </Text>
      </View>
    </Screen>
  )
}

/**
 * Which surah, when «تسميع» was opened from over the surah list: the one
 * being memorized and the one last read first, then all of them by name.
 */
function SurahChooser({ onPick }: { onPick: (surah: number) => void }) {
  const { colors, radius } = useTokens()
  const plan = useMemorize((st) => st.plan)
  const lastRead = useQuranStore((st) => st.lastRead)
  const [q, setQ] = useState('')
  const all = useMemo(() => Array.from({ length: 114 }, (_, i) => i + 1), [])
  const shown = useMemo(() => {
    const n = normalizeAr(q.trim())
    if (!n) return all
    return all.filter((id) => normalizeAr(SURAH_NAMES[id] ?? '').includes(n) || String(id) === q.trim())
  }, [q, all])
  const quick = [
    plan ? { id: plan.id, why: 'اللي بتحفظها' } : null,
    lastRead && lastRead.surahId !== plan?.id ? { id: lastRead.surahId, why: 'آخر قراءة' } : null,
  ].filter((x): x is { id: number; why: string } => !!x)

  return (
    <Screen>
      <ScreenHeader title="تسميع" subtitle="اختار السورة اللي هتسمّعها من حفظك" />
      <View style={st.chooserTop}>
        <SearchField value={q} onChangeText={setQ} placeholder="ابحث عن سورة…" />
        {!q && quick.length ? (
          <View style={st.quickRow}>
            {quick.map((x) => (
              <PressableScale key={x.id} onPress={() => onPick(x.id)} haptic="Light" scaleTo={0.96}>
                <View style={[st.quick, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
                  <Text style={[st.quickName, { color: colors.textPrimary }]}>{SURAH_NAMES[x.id]}</Text>
                  <Text style={[st.quickWhy, { color: colors.textSecondary }]}>{x.why}</Text>
                </View>
              </PressableScale>
            ))}
          </View>
        ) : null}
      </View>
      <FlatList
        data={shown}
        keyExtractor={(id) => String(id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={st.chooserList}
        renderItem={({ item: id }) => (
          <PressableScale onPress={() => onPick(id)} haptic="Light" scaleTo={0.98}>
            <View style={[st.surahRow, { borderBottomColor: colors.border }]}>
              <Text style={[st.surahNum, { color: colors.quranOrnament }]}>{toArabicNum(id)}</Text>
              <Text style={[st.surahName, { color: colors.textPrimary }]}>{SURAH_NAMES[id]}</Text>
              <Icon name="mic" size={16} color={colors.textSecondary} />
            </View>
          </PressableScale>
        )}
      />
    </Screen>
  )
}

/** From which ayah to which: two steppers, and the whole surah in one tap. */
function RangePicker({ from, to, last, onChange }: {
  from: number
  to: number
  last: number
  onChange: (next: { from: number; to: number }) => void
}) {
  const { colors, radius } = useTokens()
  const whole = from === 1 && to === last
  const stepper = (label: string, value: number, min: number, max: number, set: (v: number) => void) => (
    <View style={st.stepper}>
      <Text style={[st.stepLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={[st.stepBox, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
        <PressableScale onPress={() => set(Math.min(max, value + 1))} haptic="Light" scaleTo={0.85} accessibilityLabel={`${label} زوّد`}>
          <View style={st.stepBtn}><Icon name="plus" size={16} color={value >= max ? colors.textSecondary : colors.textPrimary} /></View>
        </PressableScale>
        <Text style={[st.stepValue, { color: colors.textPrimary }]}>{toArabicNum(value)}</Text>
        <PressableScale onPress={() => set(Math.max(min, value - 1))} haptic="Light" scaleTo={0.85} accessibilityLabel={`${label} قلّل`}>
          <View style={st.stepBtn}><Text style={[st.minus, { color: value <= min ? colors.textSecondary : colors.textPrimary }]}>−</Text></View>
        </PressableScale>
      </View>
    </View>
  )
  return (
    <View style={st.range}>
      <View style={st.rangeRow}>
        {stepper('من آية', from, 1, last, (v) => onChange({ from: v, to: Math.max(v, to) }))}
        {stepper('لحد آية', to, from, last, (v) => onChange({ from, to: v }))}
      </View>
      {!whole ? (
        <PressableScale onPress={() => onChange({ from: 1, to: last })} haptic="Light" scaleTo={0.96}>
          <Text style={[st.wholeLink, { color: colors.primary }]}>{`السورة كلها (${toArabicNum(last)} آية)`}</Text>
        </PressableScale>
      ) : null}
    </View>
  )
}

/** «٢٨ من ٣٠ كلمة صح», and what to look at. */
function Summary({ result, total }: { result: CheckResult; total: number }) {
  const { colors, radius } = useTokens()
  const review = result.verdicts.filter((v) => v.kind === 'wrong').length
  const missed = result.verdicts.filter((v) => v.kind === 'missed').length
  const extra = result.extras.length
  const clean = review + missed + extra === 0
  const lines: string[] = []
  if (review) lines.push(`${toArabicNum(review)} ${review === 1 ? 'كلمة تراجعها' : 'كلمات تراجعها'}`)
  if (missed) lines.push(`${toArabicNum(missed)} ${missed === 1 ? 'كلمة نسيتها' : 'كلمات نسيتها'}`)
  if (extra) lines.push(`${toArabicNum(extra)} ${extra === 1 ? 'كلمة زيادة' : 'كلمات زيادة'}`)
  if (result.reached < total) lines.push(`وقفت عند ${toArabicNum(result.reached)} من ${toArabicNum(total)} كلمة`)
  return (
    <View style={[st.summary, { backgroundColor: colors.surface2, borderRadius: radius.lg }]}>
      <Text style={[st.score, { color: clean ? colors.success : colors.textPrimary }]}>
        {`${toArabicNum(result.correct)} من ${toArabicNum(result.reached)} كلمة صح`}
      </Text>
      <Text style={[st.sumLine, { color: colors.textSecondary }]}>
        {clean && result.reached === total ? 'ما شاء الله، سمّعت المقطع كله صح.' : lines.join(' · ')}
      </Text>
      <Text style={[st.caveat, { color: colors.textSecondary }]}>
        بيحكم على الكلمات بس، مش على التشكيل والتجويد. ولو علّم على كلمة انت متأكد منها، اسمع الصح وقارن.
      </Text>
    </View>
  )
}

/** The passage with each word marked, ayah by ayah, each with its «اسمع الصح». */
function Judged({ expected, result, fontSize, onListen }: {
  expected: ExpectedWord[]
  result: CheckResult
  fontSize: number
  onListen: (ayah: number) => void
}) {
  const { colors, typography } = useTokens()
  const ayahs = [...new Set(expected.map((w) => w.ayah))]
  return (
    <View style={st.judged}>
      {ayahs.map((ayah) => {
        const idx = expected.map((w, i) => (w.ayah === ayah ? i : -1)).filter((i) => i >= 0)
        const flagged = idx.some((i) => result.verdicts[i].kind === 'wrong' || result.verdicts[i].kind === 'missed')
          || result.extras.some((x) => idx.includes(x.before) || (x.before === idx[idx.length - 1] + 1 && x.before <= result.reached))
        return (
          <View key={ayah} style={st.ayahRow}>
            <Text style={[st.verse, { fontSize, lineHeight: fontSize * 2, fontFamily: typography.arabicQuran, color: colors.quranText }]}>
              {idx.map((i) => {
                const v = result.verdicts[i]
                const extrasHere = result.extras.filter((x) => x.before === i)
                const style =
                  v.kind === 'ok' ? { color: colors.quranText }
                    : v.kind === 'wrong' ? { color: colors.error, textDecorationLine: 'underline' as const }
                      : v.kind === 'missed' ? { color: colors.warning, textDecorationLine: 'underline' as const, textDecorationStyle: 'dotted' as const }
                        : { color: alpha(colors.quranText, 0.35) }
                return (
                  <React.Fragment key={i}>
                    {extrasHere.map((x, k) => (
                      <Text key={`x${k}`} style={{ color: colors.warning, fontSize: fontSize * 0.6, fontFamily: typography.arabicUI }}>
                        {` [+${x.heard}] `}
                      </Text>
                    ))}
                    <Text style={style}>{expected[i].text}</Text>
                    {v.kind === 'wrong' ? (
                      <Text style={{ color: colors.error, fontSize: fontSize * 0.55, fontFamily: typography.arabicUI }}>
                        {` (سمعت: ${v.heard}) `}
                      </Text>
                    ) : ' '}
                  </React.Fragment>
                )
              })}
              <Text style={{ color: colors.quranOrnament, fontSize: fontSize * 0.68, fontFamily: typography.arabicUI }}>
                {`﴿${toArabicNum(ayah)}﴾`}
              </Text>
            </Text>
            {flagged ? (
              <PressableScale onPress={() => onListen(ayah)} haptic="Light" scaleTo={0.94} accessibilityLabel={`اسمع الآية ${toArabicNum(ayah)} صح`}>
                <View style={[st.listen, { borderColor: colors.borderControl }]}>
                  <Icon name="headphones" size={14} color={colors.primary} />
                  <Text style={[st.listenTxt, { color: colors.primary }]}>اسمع الصح</Text>
                </View>
              </PressableScale>
            ) : null}
          </View>
        )
      })}
      <Legend />
    </View>
  )
}

function Legend() {
  const { colors } = useTokens()
  const item = (color: string, label: string) => (
    <View style={st.legendItem}>
      <View style={[st.legendDot, { backgroundColor: color }]} />
      <Text style={[st.legendTxt, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  )
  return (
    <View style={st.legend}>
      {item(colors.error, 'راجعها')}
      {item(colors.warning, 'نسيتها أو زيادة')}
      {item(alpha(colors.quranText, 0.35), 'لسه ما وصلتلهاش')}
    </View>
  )
}

function Button({ label, icon, onPress, primary, quiet }: {
  label: string
  icon?: 'download' | 'read' | 'eyeOff'
  onPress: () => void
  primary?: boolean
  quiet?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      <View
        style={[
          st.button,
          {
            borderRadius: radius.md,
            backgroundColor: primary ? colors.primary : 'transparent',
            borderColor: primary ? colors.primary : colors.borderControl,
            borderWidth: quiet ? 0 : 1,
          },
        ]}
      >
        {icon ? <Icon name={icon} size={16} color={primary ? colors.textOnPrimary : colors.textPrimary} /> : null}
        <Text style={[st.buttonTxt, { color: primary ? colors.textOnPrimary : quiet ? colors.textSecondary : colors.textPrimary }]}>
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const st = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 16 },
  body: { paddingHorizontal: 16, paddingBottom: 220, gap: 14 },
  spin: { marginTop: 40 },
  note: { fontSize: 13, textAlign: 'center' },
  paper: { borderWidth: StyleSheet.hairlineWidth, padding: 18 },
  verse: { textAlign: 'left', writingDirection: 'rtl' },
  hidden: { fontSize: 14, textAlign: 'center', paddingVertical: 28, lineHeight: 22 },
  judged: { gap: 14 },
  ayahRow: { gap: 6 },
  listen: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5,
  },
  listenTxt: { fontSize: 12, fontWeight: '700' },
  summary: { padding: 16, gap: 6 },
  score: { fontSize: 20, fontWeight: '800', textAlign: 'left' },
  sumLine: { fontSize: 14, textAlign: 'left', lineHeight: 21 },
  caveat: { fontSize: 11, textAlign: 'left', lineHeight: 17, marginTop: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendTxt: { fontSize: 11 },
  dock: { position: 'absolute', start: 0, end: 0, bottom: 40, alignItems: 'center', gap: 8 },
  clock: { fontSize: 14, fontWeight: '700' },
  mic: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  micLabel: { fontSize: 13, fontWeight: '700' },
  chooserTop: { paddingHorizontal: 16, gap: 12, paddingBottom: 8 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quick: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  quickName: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  quickWhy: { fontSize: 11, textAlign: 'left', marginTop: 2 },
  chooserList: { paddingHorizontal: 16, paddingBottom: 120 },
  surahRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  surahNum: { width: 30, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  surahName: { flex: 1, fontSize: 16, fontWeight: '700', textAlign: 'left' },
  range: { gap: 10 },
  rangeRow: { flexDirection: 'row', gap: 12 },
  stepper: { flex: 1, gap: 6 },
  stepLabel: { fontSize: 12, fontWeight: '700', textAlign: 'left' },
  stepBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, height: 46 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 17, fontWeight: '800' },
  minus: { fontSize: 22, fontWeight: '700', lineHeight: 24 },
  wholeLink: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 18 },
  buttonTxt: { fontSize: 15, fontWeight: '800' },
})
