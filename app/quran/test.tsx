import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import {
  getJuzAyahs, getJuzTajweed, getAyahTafsir, getQuranSurah,
  juzOfHizb, juzOfQuarter, ayahBracket,
  type QuranJuzAyah,
} from '@/quranApi'
import {
  buildQuiz, buildPassage, narrow, MODE_LABEL, SCOPE_LABEL,
  type QuizMode, type QuizScope, type QuizQuestion, type PassagePart,
} from '@/quiz'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useQuranStore } from '@/store/quran'
import { SURAH_NAMES } from '@/api'
import { useAyahPlayback } from '@/hooks/useAyahPlayback'
import { useAyahRepeat } from '@/store/ayahRepeat'
import { HUSARY_MUJAWWAD } from '@/components/ListenSourceSheet'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const SCOPES: QuizScope[] = ['juz', 'hizb', 'rub']
/**
 * The two tests that are read rather than answered one at a time.
 *
 * Both put gaps into a running passage, which only means anything with the
 * verses around it; the other three ask about a single verse and are better
 * off on a card of its own.
 */
const AS_PAGE: QuizMode[] = ['ayah', 'words']

const MODES: QuizMode[] = ['ayah', 'words', 'listen', 'tajweed', 'tafsir']

export default function QuranTestScreen() {
  const { colors, radius, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const { fontSize } = useQuranStore()

  // ── what to be tested on ───────────────────────────────────────────────
  /**
   * The divisions this surah falls in.
   *
   * Opened from a surah, the test should not offer a juz the surah never
   * reaches — Al-Baqarah is in juz 1 to 3, and juz 5 has nothing of it.
   * Opened from anywhere else, everything is on offer.
   */
  const { surah } = useLocalSearchParams<{ surah?: string }>()
  const surahId = Number(surah) || 0
  const surahName = surahId ? SURAH_NAMES[surahId] : null

  const [juzList, setJuzList] = useState<number[]>([])
  const [quarterList, setQuarterList] = useState<number[]>([])

  useEffect(() => {
    if (!surahId) return
    let live = true
    getQuranSurah(surahId)
      .then((s) => {
        if (!live) return
        setJuzList([...new Set(s.ayahs.map((a) => a.juz))].sort((x, y) => x - y))
        setQuarterList(
          [...new Set(s.ayahs.map((a) => a.hizbQuarter))].sort((x, y) => x - y)
        )
      })
      // Without the surah the pickers simply stay open to everything.
      .catch(() => {})
    return () => { live = false }
  }, [surahId])

  const hizbList = useMemo(
    () => [...new Set(quarterList.map((q) => Math.floor((q - 1) / 4) + 1))].sort((x, y) => x - y),
    [quarterList]
  )

  const allowedJuz = juzList.length ? juzList : Array.from({ length: 30 }, (_, i) => i + 1)
  const allowedHizb = hizbList.length ? hizbList : Array.from({ length: 60 }, (_, i) => i + 1)

  const [scope, setScope] = useState<QuizScope>('hizb')
  const [juz, setJuz] = useState(1)
  const [hizb, setHizb] = useState(1)
  const [rub, setRub] = useState(1)
  const [mode, setMode] = useState<QuizMode>('ayah')

  // ── the run ────────────────────────────────────────────────────────────
  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [passage, setPassage] = useState<PassagePart[]>([])
  /** Gaps the reader has opened, by `${ayah}` or `${ayah}:${word}`. */
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  const [tafsir, setTafsir] = useState<string | null>(null)
  const [tafsirLoading, setTafsirLoading] = useState(false)

  /** The juz that holds whatever was chosen — one fetch covers all three. */
  const allowedRub = useMemo(() => {
    if (!quarterList.length) return [1, 2, 3, 4]
    return quarterList
      .filter((q) => Math.floor((q - 1) / 4) + 1 === hizb)
      .map((q) => ((q - 1) % 4) + 1)
  }, [quarterList, hizb])

  // Whatever is chosen has to stay inside what is on offer, including after
  // the surah arrives and narrows it.
  useEffect(() => {
    if (!allowedJuz.includes(juz)) setJuz(allowedJuz[0])
  }, [allowedJuz, juz])
  useEffect(() => {
    if (!allowedHizb.includes(hizb)) setHizb(allowedHizb[0])
  }, [allowedHizb, hizb])
  useEffect(() => {
    if (!allowedRub.includes(rub)) setRub(allowedRub[0])
  }, [allowedRub, rub])

  const sourceJuz =
    scope === 'juz' ? juz
      : scope === 'hizb' ? juzOfHizb(hizb)
        : juzOfQuarter((hizb - 1) * 4 + rub)

  const start = useCallback(async () => {
    setRunning(true)
    setLoading(true)
    setError(null)
    setAt(0)
    setShown(false)
    setTafsir(null)

    try {
      const all = await getJuzAyahs(sourceJuz)
      const chosen = narrow(all, scope, hizb, rub)

      let tajweedText: Record<number, string> = {}
      if (mode === 'tajweed') {
        // The marked-up edition of the same juz, keyed the same way.
        tajweedText = await getJuzTajweed(sourceJuz)
      }

      const seed = Date.now()
      setRevealed(new Set())

      if (AS_PAGE.includes(mode)) {
        const parts = buildPassage(mode as 'ayah' | 'words', chosen, seed)
        if (!parts.some((x) => x.hidden.length)) {
          setError('لا توجد آيات كافية في هذا النطاق. جرّب نطاقًا أوسع.')
        }
        setPassage(parts)
        setQuestions([])
        return
      }

      const qs = buildQuiz(mode, chosen, tajweedText, seed)
      if (!qs.length) {
        setError('لا توجد أسئلة في هذا النطاق. جرّب نطاقًا أوسع أو نوعًا آخر.')
      }
      setPassage([])
      setQuestions(qs)
    } catch {
      setError('تعذّر تحميل الآيات. تأكد من الاتصال بالإنترنت.')
    } finally {
      setLoading(false)
    }
  }, [sourceJuz, scope, hizb, rub, mode])

  const q = questions[at]

  const hiddenTotal = useMemo(
    () => passage.reduce((n, part) => n + (part.reveal === 'ayah'
      ? (part.hidden.length ? 1 : 0)
      : part.hidden.length), 0),
    [passage]
  )
  const hiddenLeft = hiddenTotal - revealed.size

  const open = useCallback((key: string) => {
    setRevealed((prev) => {
      const next = new Set(prev)
      next.add(key)
      return next
    })
  }, [])

  /**
   * The recitation for the listening test.
   *
   * A juz runs across surahs, so the surah is taken from the question rather
   * than fixed for the run. The verse is heard on its own: the repeat is set
   * to one pass, which is what stops playback at the end of it.
   */
  const { playWith, playState } = useAyahPlayback(
    q?.ayah.surahNumber ?? 0,
    HUSARY_MUJAWWAD.reciterId,
    HUSARY_MUJAWWAD.moshafId,
  )
  const { setLoop } = useAyahRepeat()

  const hear = useCallback(async () => {
    if (!q) return
    const outcome = await playWith(
      q.ayah.numberInSurah,
      HUSARY_MUJAWWAD.reciterId,
      HUSARY_MUJAWWAD.moshafId,
    )
    if (outcome !== 'ok') { setLoop(null); return }
    setLoop({ scope: 'one', times: 1, ayahNum: q.ayah.numberInSurah, remaining: 0 })
  }, [q, playWith, setLoop])

  // Tafsir is the one answer that is not already in hand.
  useEffect(() => {
    if (!shown || mode !== 'tafsir' || !q) return
    let live = true
    setTafsirLoading(true)
    getAyahTafsir(q.ayah.surahNumber, q.ayah.numberInSurah)
      .then((text) => { if (live) setTafsir(text || 'لا يتوفّر تفسير لهذه الآية.') })
      .catch(() => { if (live) setTafsir('تعذّر تحميل التفسير.') })
      .finally(() => { if (live) setTafsirLoading(false) })
    return () => { live = false }
  }, [shown, mode, q])

  const step = (delta: number) => {
    setAt((i) => Math.max(0, Math.min(questions.length - 1, i + delta)))
    setShown(false)
    setTafsir(null)
  }

  const rangeLabel = useMemo(() => {
    if (scope === 'juz') return `الجزء ${toArabicNum(juz)}`
    if (scope === 'hizb') return `الحزب ${toArabicNum(hizb)}`
    return `الربع ${toArabicNum(rub)} من الحزب ${toArabicNum(hizb)}`
  }, [scope, juz, hizb, rub])

  // ── setup ──────────────────────────────────────────────────────────────
  if (!running) {
    return (
      <Screen pattern="grid">
        <ScreenHeader title="اختبر نفسك" subtitle="اختر النطاق ونوع الاختبار" />
        <ScrollView
          contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 120 }]}
          showsVerticalScrollIndicator={false}
        >
          <SurfaceCard padding={16} style={s.card}>
            <Text style={[s.section, { color: colors.textSecondary }]}>على ماذا تختبر؟</Text>
            <View style={s.chips}>
              {SCOPES.map((sc) => (
                <Chip
                  key={sc}
                  label={SCOPE_LABEL[sc]}
                  active={scope === sc}
                  onPress={() => setScope(sc)}
                />
              ))}
            </View>

            {scope === 'juz' ? (
              <NumberRow label="الجزء" value={juz} options={allowedJuz} onChange={setJuz} />
            ) : (
              <NumberRow label="الحزب" value={hizb} options={allowedHizb} onChange={setHizb} />
            )}
            {scope === 'rub' ? (
              <NumberRow label="الربع" value={rub} options={allowedRub} onChange={setRub} />
            ) : null}

            {surahName ? (
              <Text style={[s.scopeNote, { color: colors.textSecondary }]}>
                المعروض ما تقع فيه {surahName} فقط
              </Text>
            ) : null}
          </SurfaceCard>

          <SurfaceCard padding={16} style={s.card}>
            <Text style={[s.section, { color: colors.textSecondary }]}>نوع الاختبار</Text>
            {MODES.map((m) => (
              <PressableScale key={m} onPress={() => setMode(m)} haptic="Light" scaleTo={0.98}>
                <View
                  style={[
                    s.modeRow,
                    {
                      backgroundColor: mode === m ? alpha(colors.primary, 0.1) : colors.surface,
                      borderColor: mode === m ? alpha(colors.primary, 0.4) : colors.border,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <View
                    style={[
                      s.modeIcon,
                      {
                        borderRadius: radius.sm,
                        backgroundColor: alpha(
                          mode === m ? colors.primary : colors.textSecondary, 0.12
                        ),
                      },
                    ]}
                  >
                    <Icon
                      name={m === 'ayah' ? 'book'
                        : m === 'words' ? 'textSize'
                          : m === 'listen' ? 'headphones'
                            : m === 'tajweed' ? 'palette' : 'school'}
                      size={17}
                      color={mode === m ? colors.primary : colors.textSecondary}
                    />
                  </View>
                  <View style={s.flex}>
                    <Text style={[s.modeTitle, { color: colors.textPrimary }]}>
                      {MODE_LABEL[m].title}
                    </Text>
                    <Text style={[s.modeHint, { color: colors.textSecondary }]}>
                      {MODE_LABEL[m].hint}
                    </Text>
                  </View>
                  {mode === m ? <Icon name="check" size={16} color={colors.primary} /> : null}
                </View>
              </PressableScale>
            ))}
          </SurfaceCard>

          <PressableScale onPress={() => void start()} haptic="Medium" scaleTo={0.97}>
            <View style={[s.go, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="play" size={16} color={colors.textOnPrimary} />
              <Text style={[s.goText, { color: colors.textOnPrimary }]}>
                ابدأ — {rangeLabel}
              </Text>
            </View>
          </PressableScale>
        </ScrollView>
      </Screen>
    )
  }

  // ── the test ───────────────────────────────────────────────────────────
  return (
    <Screen pattern="grid">
      <ScreenHeader
        title={rangeLabel}
        subtitle={MODE_LABEL[mode].title}
        onBack={() => setRunning(false)}
      />

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loading, { color: colors.textSecondary }]}>جارٍ تجهيز الأسئلة…</Text>
        </View>
      ) : error ? (
        <EmptyState
          icon="wifi"
          tone="error"
          title="تعذّر البدء"
          hint={error}
          actionLabel="رجوع"
          onAction={() => setRunning(false)}
        />
      ) : AS_PAGE.includes(mode) ? (
        <ScrollView
          contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 140 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[s.progress, { color: colors.textSecondary }]}>
            {hiddenLeft > 0
              ? `بقي ${toArabicNum(hiddenLeft)} من ${toArabicNum(hiddenTotal)}`
              : 'كشفت الجميع'}
          </Text>

          <View
            style={[
              s.page,
              {
                backgroundColor: colors.quranPaper,
                borderColor: colors.quranPaperBorder,
                borderRadius: radius.lg,
              },
            ]}
          >
            <Text
              style={[
                s.pageText,
                {
                  color: colors.quranText,
                  fontSize,
                  lineHeight: fontSize * 2.15,
                  fontFamily: typography.arabicQuran,
                },
              ]}
            >
              {passage.map((part) => (
                <Text key={part.ayah.number} style={{ fontFamily: typography.arabicQuran }}>
                  {part.words.map((word, i) => {
                    const key = part.reveal === 'ayah'
                      ? String(part.ayah.number)
                      : `${part.ayah.number}:${i}`
                    const covered = part.hidden.includes(i) && !revealed.has(key)
                    return (
                      <Text
                        key={i}
                        onPress={covered ? () => open(key) : undefined}
                        suppressHighlighting
                        style={
                          covered
                            // Transparent ink over a block: the line breaks
                            // stay exactly as they were, so opening a gap
                            // does not shift the page under the reader.
                            ? {
                                color: 'transparent',
                                backgroundColor: alpha(colors.quranText, 0.1),
                              }
                            : undefined
                        }
                      >
                        {word}{' '}
                      </Text>
                    )
                  })}
                  <Text
                    style={{
                      color: colors.quranOrnament,
                      fontSize: fontSize * 0.68,
                      fontFamily: typography.arabicUI,
                    }}
                  >
                    {ayahBracket(part.ayah.numberInSurah)}{' '}
                  </Text>
                </Text>
              ))}
            </Text>
          </View>

          <Text style={[s.pageHint, { color: colors.textSecondary }]}>
            اضغط على أي موضع مغطّى لكشفه
          </Text>

          <View style={s.nav}>
            <NavBtn
              label="غطِّ من جديد"
              disabled={hiddenLeft === hiddenTotal}
              onPress={() => setRevealed(new Set())}
            />
            <NavBtn
              label="اختبار جديد"
              primary
              disabled={false}
              onPress={() => void start()}
            />
          </View>
        </ScrollView>
      ) : q ? (
        <ScrollView
          contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 140 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[s.progress, { color: colors.textSecondary }]}>
            {toArabicNum(at + 1)} من {toArabicNum(questions.length)}
          </Text>

          <SurfaceCard padding={18} style={s.card}>
            <Text
              style={[
                s.verse,
                {
                  color: colors.quranText,
                  fontSize,
                  lineHeight: fontSize * 2.1,
                  fontFamily: typography.arabicQuran,
                },
              ]}
            >
              {q.prompt}
            </Text>

            {mode === 'listen' ? (
              <PressableScale onPress={() => void hear()} haptic="Medium" scaleTo={0.95}>
                <View
                  style={[
                    s.hear,
                    {
                      backgroundColor: alpha(colors.primary, 0.12),
                      borderColor: alpha(colors.primary, 0.4),
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <Icon
                    name={playState === 'loading' ? 'clock' : 'play'}
                    size={22}
                    color={colors.primary}
                  />
                  <Text style={[s.hearText, { color: colors.primary }]}>
                    {playState === 'loading' ? 'جارٍ التحميل…' : 'سماع'}
                  </Text>
                </View>
              </PressableScale>
            ) : null}
            {q.note ? (
              <Text style={[s.note, { color: colors.textSecondary }]}>{q.note}</Text>
            ) : null}
          </SurfaceCard>

          {mode === 'listen' ? null : shown ? (
            <SurfaceCard padding={18} style={[s.card, { borderColor: alpha(colors.primary, 0.4) }]}>
              <Text style={[s.answerLabel, { color: colors.primary }]}>الإجابة</Text>
              {mode === 'tafsir' ? (
                tafsirLoading ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text style={[s.tafsir, { color: colors.textPrimary }]}>{tafsir}</Text>
                )
              ) : (
                <Text
                  style={[
                    s.verse,
                    mode === 'tajweed'
                      ? { color: colors.textPrimary, fontSize: 20, lineHeight: 32 }
                      : {
                          color: colors.quranText,
                          fontSize,
                          lineHeight: fontSize * 2.1,
                          fontFamily: typography.arabicQuran,
                        },
                  ]}
                >
                  {q.answer}
                </Text>
              )}
            </SurfaceCard>
          ) : (
            <PressableScale onPress={() => setShown(true)} haptic="Light" scaleTo={0.97}>
              <View
                style={[
                  s.reveal,
                  { borderColor: colors.border, borderRadius: radius.md },
                ]}
              >
                <Icon name="search" size={15} color={colors.textSecondary} />
                <Text style={[s.revealText, { color: colors.textSecondary }]}>
                  اعرض الإجابة
                </Text>
              </View>
            </PressableScale>
          )}

          <View style={s.nav}>
            <NavBtn
              label="السابق"
              disabled={at === 0}
              onPress={() => step(-1)}
            />
            <NavBtn
              label="التالي"
              primary
              disabled={at >= questions.length - 1}
              onPress={() => step(1)}
            />
          </View>
        </ScrollView>
      ) : (
        <EmptyState
          icon="book"
          title="لا أسئلة"
          hint="جرّب نطاقًا أوسع أو نوعًا آخر من الاختبار."
          actionLabel="رجوع"
          onAction={() => setRunning(false)}
        />
      )}
    </Screen>
  )
}


function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.92}>
      <View
        style={[
          s.chip,
          {
            backgroundColor: active ? colors.primary : 'transparent',
            borderColor: active ? colors.primary : colors.border,
            borderRadius: radius.sm,
          },
        ]}
      >
        <Text
          style={[s.chipText, { color: active ? colors.textOnPrimary : colors.textSecondary }]}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

/** − number + , bounded to the division's range. */
/** − value + , stepping through the divisions that are on offer. */
function NumberRow({
  label, value, options, onChange,
}: {
  label: string
  value: number
  options: number[]
  onChange: (n: number) => void
}) {
  const { colors, radius } = useTokens()
  const at = Math.max(0, options.indexOf(value))
  const first = at <= 0
  const last = at >= options.length - 1

  return (
    <View style={s.numberRow}>
      <Text style={[s.numberLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={s.stepper}>
        <Step sign="−" disabled={first} onPress={() => onChange(options[at - 1])} />
        <View
          style={[
            s.numberBox,
            { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm },
          ]}
        >
          <Text style={[s.numberValue, { color: colors.textPrimary }]}>{toArabicNum(value)}</Text>
          <Text style={[s.numberMax, { color: colors.textSecondary }]}>
            {options.length > 1
              ? `${toArabicNum(options[0])} – ${toArabicNum(options[options.length - 1])}`
              : 'وحيد'}
          </Text>
        </View>
        <Step sign="+" disabled={last} onPress={() => onChange(options[at + 1])} />
      </View>
    </View>
  )
}
function Step({ sign, onPress, disabled }: { sign: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.step,
          { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.35 : 1 },
        ]}
      >
        <Text style={[s.stepSign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

function NavBtn({
  label, onPress, disabled, primary = false,
}: {
  label: string
  onPress: () => void
  disabled: boolean
  primary?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.flex}>
      <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96} disabled={disabled}>
        <View
          style={[
            s.navBtn,
            {
              backgroundColor: primary ? colors.primary : 'transparent',
              borderColor: primary ? colors.primary : colors.border,
              borderRadius: radius.md,
              opacity: disabled ? 0.35 : 1,
            },
          ]}
        >
          <Text
            style={[
              s.navText,
              { color: primary ? colors.textOnPrimary : colors.textSecondary },
            ]}
          >
            {label}
          </Text>
        </View>
      </PressableScale>
    </View>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  card: { marginBottom: 0 },
  flex: { flex: 1 },

  section: { fontSize: 12, fontWeight: '700', marginBottom: 10 },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: { fontSize: 13, fontWeight: '700' },

  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  numberLabel: { fontSize: 13, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepSign: { fontSize: 20, fontWeight: '700', lineHeight: 24 },
  numberBox: {
    minWidth: 84,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  numberValue: { fontSize: 22, fontWeight: '800' },
  numberMax: { fontSize: 10, marginTop: -2 },

  scopeNote: { fontSize: 11, marginTop: 12, textAlign: 'center' },

  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  modeIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontSize: 14, fontWeight: '700' },
  modeHint: { fontSize: 11, marginTop: 2, lineHeight: 15 },

  go: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    marginTop: 4,
  },
  goText: { fontSize: 15, fontWeight: '700' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loading: { fontSize: 13 },

  page: { padding: 18, borderWidth: StyleSheet.hairlineWidth },
  pageText: { textAlign: 'justify', writingDirection: 'rtl' },
  pageHint: { fontSize: 11, textAlign: 'center' },

  progress: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  verse: { textAlign: 'center', writingDirection: 'rtl' },
  note: { fontSize: 11, textAlign: 'center', marginTop: 12, lineHeight: 16 },

  hear: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    marginTop: 16,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hearText: { fontSize: 15, fontWeight: '700' },

  answerLabel: { fontSize: 11, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  tafsir: { fontSize: 14, lineHeight: 26, textAlign: 'right', writingDirection: 'rtl' },

  reveal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  revealText: { fontSize: 14, fontWeight: '600' },

  nav: { flexDirection: 'row', gap: 10, marginTop: 4 },
  navBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  navText: { fontSize: 14, fontWeight: '700' },
})
