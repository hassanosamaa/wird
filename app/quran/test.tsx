import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator, BackHandler, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import { getAyahTafsir, type QuranJuzAyah } from '@/quranApi'
import {
  buildQuiz, loadRange, quartersOfSurah, MODE_LABEL,
  type QuizMode, type QuizScope, type QuizQuestion,
} from '@/quiz'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, typography as T } from '@/theme/tokens'
import { useQuranStore } from '@/store/quran'
import { SURAH_NAMES } from '@/api'
import { useAyahPlayback } from '@/hooks/useAyahPlayback'
import { useAyahRepeat } from '@/store/ayahRepeat'
import { HUSARY_MUJAWWAD } from '@/components/ListenSourceSheet'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Ten questions: long enough to mean something, short enough to finish. */
const QUESTION_COUNT = 10

const SCOPES: { value: QuizScope; label: string }[] = [
  { value: 'juz', label: 'جزء' },
  { value: 'hizb', label: 'حزب' },
  { value: 'rub', label: 'ربع' },
]

const MODES: QuizMode[] = ['ayah', 'words', 'listen', 'tafsir']

const MODE_ICON: Record<QuizMode, IconName> = {
  ayah: 'book',
  words: 'textSize',
  listen: 'headphones',
  tafsir: 'school',
}

/** The question each test asks, said plainly above the verse. */
const MODE_ASK: Record<QuizMode, string> = {
  ayah: 'ما الآية التي تأتي بعد هذه؟',
  words: 'أكمل الكلمات الناقصة',
  listen: 'اقرأ الآية بصوتك، ثم استمع وقارن',
  tafsir: 'ما معنى هذه الآية؟',
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

type Phase = 'setup' | 'loading' | 'error' | 'quiz' | 'done'

export default function QuranTestScreen() {
  const { colors, radius, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const { fontSize } = useQuranStore()

  // ── what to be tested on ───────────────────────────────────────────────
  /**
   * Opened from a surah, only the parts that surah falls in are offered.
   * Worked out from the bundled quarter boundaries, so it needs no network.
   */
  const { surah } = useLocalSearchParams<{ surah?: string }>()
  const surahId = Number(surah) || 0
  const surahName = surahId >= 1 && surahId <= 114 ? SURAH_NAMES[surahId] : null

  const quarterList = useMemo(
    () => (surahName ? quartersOfSurah(surahId) : []),
    [surahId, surahName]
  )
  const allowedJuz = useMemo(
    () => (quarterList.length
      ? [...new Set(quarterList.map((q) => Math.ceil(q / 8)))]
      : range(30)),
    [quarterList]
  )
  const allowedHizb = useMemo(
    () => (quarterList.length
      ? [...new Set(quarterList.map((q) => Math.ceil(q / 4)))]
      : range(60)),
    [quarterList]
  )

  const [scope, setScope] = useState<QuizScope>('hizb')
  const [juz, setJuz] = useState(() => allowedJuz[0])
  const [hizb, setHizb] = useState(() => allowedHizb[0])
  const [rub, setRub] = useState(1)
  const [mode, setMode] = useState<QuizMode>('ayah')

  const allowedRub = useMemo(() => {
    if (!quarterList.length) return [1, 2, 3, 4]
    const inHizb = quarterList
      .filter((q) => Math.ceil(q / 4) === hizb)
      .map((q) => ((q - 1) % 4) + 1)
    return inHizb.length ? inHizb : [1, 2, 3, 4]
  }, [quarterList, hizb])

  useEffect(() => {
    if (!allowedRub.includes(rub)) setRub(allowedRub[0])
  }, [allowedRub, rub])

  const rangeLabel = useMemo(() => {
    if (scope === 'juz') return `الجزء ${toArabicNum(juz)}`
    if (scope === 'hizb') return `الحزب ${toArabicNum(hizb)}`
    return `الربع ${toArabicNum(rub)} من الحزب ${toArabicNum(hizb)}`
  }, [scope, juz, hizb, rub])

  // ── the run ────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>('setup')
  const [error, setError] = useState('')
  const [partial, setPartial] = useState(false)
  const [pool, setPool] = useState<QuranJuzAyah[]>([])
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  /** What the reader said of each question, by its key. */
  const [marks, setMarks] = useState<Record<string, boolean>>({})
  const [tafsir, setTafsir] = useState<string | null>(null)
  const [tafsirLoading, setTafsirLoading] = useState(false)

  const begin = useCallback((qs: QuizQuestion[]) => {
    setQuestions(qs)
    setAt(0)
    setShown(false)
    setMarks({})
    setTafsir(null)
    setPhase('quiz')
  }, [])

  const start = useCallback(async () => {
    setPhase('loading')
    setError('')
    try {
      const got = await loadRange(scope, juz, hizb, rub)
      const qs = buildQuiz(mode, got.ayahs, Date.now(), QUESTION_COUNT)
      if (!qs.length) {
        setError('لا توجد أسئلة كافية في هذا المقدار. اختر مقدارًا أكبر أو نوعًا آخر.')
        setPhase('error')
        return
      }
      setPool(got.ayahs)
      setPartial(got.partial)
      begin(qs)
    } catch {
      setError('لا يوجد اتصال بالإنترنت، وهذا الجزء غير محفوظ على الجهاز. اتصل بالإنترنت أو افتح السورة في المصحف مرة واحدة ثم حاول مجددًا.')
      setPhase('error')
    }
  }, [scope, juz, hizb, rub, mode, begin])

  /** A fresh set from the verses already loaded — no second fetch. */
  const again = useCallback(() => {
    const qs = buildQuiz(mode, pool, Date.now(), QUESTION_COUNT)
    if (qs.length) begin(qs)
  }, [mode, pool, begin])

  const wrong = useMemo(() => questions.filter((x) => marks[x.key] === false), [questions, marks])
  const score = questions.length - wrong.length

  const q = phase === 'quiz' ? questions[at] : undefined

  // The phone's back button steps back inside the test before leaving it.
  useEffect(() => {
    if (phase === 'setup') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPhase('setup')
      return true
    })
    return () => sub.remove()
  }, [phase])

  // ── listening ──────────────────────────────────────────────────────────
  const { playWith, playState } = useAyahPlayback(
    q?.ayah.surahNumber ?? 0,
    HUSARY_MUJAWWAD.reciterId,
    HUSARY_MUJAWWAD.moshafId,
  )
  const { setLoop } = useAyahRepeat()
  const [hearFailed, setHearFailed] = useState(false)

  const hear = useCallback(async () => {
    if (!q) return
    setHearFailed(false)
    const outcome = await playWith(
      q.ayah.numberInSurah,
      HUSARY_MUJAWWAD.reciterId,
      HUSARY_MUJAWWAD.moshafId,
    )
    if (outcome !== 'ok') { setLoop(null); setHearFailed(true); return }
    // One pass of the verse: the repeat stops playback at its end.
    setLoop({ scope: 'one', times: 1, ayahNum: q.ayah.numberInSurah, remaining: 0 })
    setShown(true)
  }, [q, playWith, setLoop])

  // ── tafsir, the one answer not already in hand ─────────────────────────
  useEffect(() => {
    if (!shown || mode !== 'tafsir' || !q) return
    let live = true
    setTafsirLoading(true)
    getAyahTafsir(q.ayah.surahNumber, q.ayah.numberInSurah)
      .then((text) => { if (live) setTafsir(text || 'لا يتوفّر تفسير لهذه الآية.') })
      .catch(() => {
        if (live) setTafsir('تعذّر تحميل التفسير — يحتاج اتصالًا بالإنترنت أو تنزيل المصحف كاملًا.')
      })
      .finally(() => { if (live) setTafsirLoading(false) })
    return () => { live = false }
  }, [shown, mode, q])

  const answer = (knew: boolean) => {
    if (!q) return
    setMarks((m) => ({ ...m, [q.key]: knew }))
    setShown(false)
    setTafsir(null)
    setHearFailed(false)
    if (at + 1 >= questions.length) setPhase('done')
    else setAt(at + 1)
  }

  const verseStyle = {
    color: colors.quranText,
    fontSize,
    lineHeight: fontSize * 2.1,
    fontFamily: typography.arabicQuran,
  }

  // ── setup ──────────────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <Screen pattern="grid">
        <ScreenHeader
          title="اختبر نفسك"
          subtitle={surahName ? `في سورة ${surahName}` : 'اختبر حفظك في ثلاث خطوات'}
        />
        <ScrollView
          contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 120 }]}
          showsVerticalScrollIndicator={false}
        >
          <SurfaceCard padding={16}>
            <StepTitle n={1} title="اختر المقدار" />
            <View style={[s.segTrack, { backgroundColor: alpha(colors.textSecondary, 0.1), borderRadius: radius.md }]}>
              {SCOPES.map((sc) => {
                const on = scope === sc.value
                return (
                  <PressableScale key={sc.value} onPress={() => setScope(sc.value)} haptic="Light" scaleTo={0.96} style={s.flex}>
                    <View style={[s.seg, { borderRadius: radius.sm, backgroundColor: on ? alpha(colors.primary, 0.16) : 'transparent' }]}>
                      <Text style={[s.segText, { color: on ? colors.primary : colors.textSecondary }]}>{sc.label}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </SurfaceCard>

          <SurfaceCard padding={16}>
            <StepTitle n={2} title={scope === 'juz' ? 'أي جزء؟' : 'أي حزب؟'} />
            <View style={s.grid}>
              {(scope === 'juz' ? allowedJuz : allowedHizb).map((n) => {
                const active = scope === 'juz' ? juz === n : hizb === n
                return (
                  <Choice
                    key={n}
                    label={toArabicNum(n)}
                    active={active}
                    onPress={() => (scope === 'juz' ? setJuz(n) : setHizb(n))}
                    tile
                  />
                )
              })}
            </View>
            {scope === 'rub' ? (
              <>
                <Text style={[s.subTitle, { color: colors.textSecondary }]}>أي ربع من الحزب؟</Text>
                <View style={s.row}>
                  {allowedRub.map((n) => (
                    <Choice
                      key={n}
                      label={`الربع ${toArabicNum(n)}`}
                      active={rub === n}
                      onPress={() => setRub(n)}
                      grow
                    />
                  ))}
                </View>
              </>
            ) : null}
            {surahName ? (
              <Text style={[s.note, { color: colors.textSecondary }]}>
                {scope === 'juz' ? 'دي الأجزاء' : 'دي الأحزاب'} اللي فيها سورة {surahName} بس
              </Text>
            ) : null}
          </SurfaceCard>

          <SurfaceCard padding={16}>
            <StepTitle n={3} title="نوع الاختبار" />
            <View style={s.modes}>
              {MODES.map((m) => {
                const active = mode === m
                return (
                  <PressableScale key={m} onPress={() => setMode(m)} haptic="Light" scaleTo={0.98}>
                    <View
                      style={[
                        s.modeRow,
                        {
                          backgroundColor: active ? alpha(colors.primary, 0.1) : alpha(colors.textSecondary, 0.06),
                          borderColor: active ? alpha(colors.primary, 0.45) : 'transparent',
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <View
                        style={[
                          s.modeIcon,
                          {
                            borderRadius: radius.sm,
                            backgroundColor: alpha(active ? colors.primary : colors.textSecondary, 0.12),
                          },
                        ]}
                      >
                        <Icon
                          name={MODE_ICON[m]}
                          size={17}
                          color={active ? colors.primary : colors.textSecondary}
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
                      <View
                        style={[
                          s.radio,
                          { borderColor: active ? colors.primary : alpha(colors.textSecondary, 0.45) },
                        ]}
                      >
                        {active ? <View style={[s.radioDot, { backgroundColor: colors.primary }]} /> : null}
                      </View>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </SurfaceCard>

          <Text style={[s.summary, { color: colors.textSecondary }]}>
            {rangeLabel} · {MODE_LABEL[mode].title} · {toArabicNum(QUESTION_COUNT)} أسئلة
          </Text>
          <BigButton label="ابدأ الاختبار" icon="play" primary onPress={() => void start()} />
        </ScrollView>
      </Screen>
    )
  }

  const back = () => setPhase('setup')

  // ── loading / error ────────────────────────────────────────────────────
  if (phase === 'loading' || phase === 'error') {
    return (
      <Screen pattern="grid">
        <ScreenHeader title={rangeLabel} subtitle={MODE_LABEL[mode].title} onBack={back} />
        {phase === 'loading' ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[s.loading, { color: colors.textSecondary }]}>جارٍ تجهيز الأسئلة…</Text>
          </View>
        ) : (
          <EmptyState
            icon={error.includes('اتصال') ? 'offline' : 'book'}
            tone="error"
            title="تعذّر بدء الاختبار"
            hint={error}
            actionLabel="رجوع"
            onAction={back}
          />
        )}
      </Screen>
    )
  }

  // ── the result ─────────────────────────────────────────────────────────
  if (phase === 'done') {
    const ratio = questions.length ? score / questions.length : 0
    const verdict = ratio === 1 ? 'ما شاء الله! حفظ متقن'
      : ratio >= 0.7 ? 'أحسنت، حفظك جيد'
        : ratio >= 0.4 ? 'لا بأس، راجع ما فاتك'
          : 'يحتاج إلى مراجعة، ولا تيأس'
    return (
      <Screen pattern="grid">
        <ScreenHeader title="النتيجة" subtitle={`${rangeLabel} · ${MODE_LABEL[mode].title}`} onBack={back} />
        <ScrollView
          contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 120 }]}
          showsVerticalScrollIndicator={false}
        >
          <SurfaceCard padding={24}>
            <View style={s.scoreWrap}>
              <Icon name="trophy" size={34} color={colors.primary} />
              <Text style={[s.score, { color: colors.textPrimary }]}>
                {toArabicNum(score)} / {toArabicNum(questions.length)}
              </Text>
              <Text style={[s.verdict, { color: colors.textSecondary }]}>{verdict}</Text>
            </View>
          </SurfaceCard>

          {wrong.length ? (
            <SurfaceCard padding={16}>
              <Text style={[s.subTitle, { color: colors.textSecondary, marginTop: 0 }]}>
                راجع هذه الآيات
              </Text>
              {wrong.map((w) => (
                <View key={w.key} style={[s.missRow, { borderColor: colors.border }]}>
                  <Icon name="x" size={16} color={colors.error} />
                  <Text style={[s.missText, { color: colors.textPrimary }]}>
                    سورة {w.ayah.surahName} — الآية {toArabicNum(w.ayah.numberInSurah)}
                  </Text>
                </View>
              ))}
            </SurfaceCard>
          ) : null}

          {wrong.length ? (
            <BigButton label="أعد ما أخطأت فيه" icon="repeat" primary onPress={() => begin(wrong)} />
          ) : null}
          <BigButton label="اختبار جديد بنفس الاختيار" icon="shuffle" primary={!wrong.length} onPress={again} />
          <BigButton label="غيّر الاختيار" icon="settings" onPress={back} />
        </ScrollView>
      </Screen>
    )
  }

  // ── the test ───────────────────────────────────────────────────────────
  if (!q) return null
  const progress = (at + 1) / questions.length

  return (
    <Screen pattern="grid">
      <ScreenHeader title={rangeLabel} subtitle={MODE_LABEL[mode].title} onBack={back} />
      <ScrollView
        contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.progressRow}>
          <Text style={[s.progressText, { color: colors.textPrimary }]}>
            {toArabicNum(at + 1)} / {toArabicNum(questions.length)}
          </Text>
          <View style={[s.track, { backgroundColor: alpha(colors.textSecondary, 0.15) }]}>
            <View
              style={[s.fill, { width: `${progress * 100}%`, backgroundColor: colors.primary }]}
            />
          </View>
        </View>

        {partial ? (
          <Text style={[s.note, { color: colors.textSecondary, marginTop: 0 }]}>
            بدون إنترنت: الأسئلة مما هو محفوظ على الجهاز من هذا المقدار فقط
          </Text>
        ) : null}

        <Text style={[s.ask, { color: colors.textPrimary }]}>{MODE_ASK[mode]}</Text>

        {/* the verse */}
        <View
          style={[
            s.paper,
            {
              backgroundColor: colors.quranPaper,
              borderColor: colors.quranPaperBorder,
              borderRadius: radius.lg,
            },
          ]}
        >
          {mode === 'words' && q.words && q.hidden ? (
            <Text style={[s.verse, verseStyle]}>
              {q.words.map((w, i) => {
                const gap = q.hidden!.includes(i)
                return (
                  <Text
                    key={i}
                    style={
                      gap
                        ? shown
                          ? { color: colors.primary }
                          // Ink the same shade as its block keeps the line breaks
                          // where they will be once the word is shown. Not
                          // 'transparent': Android reads a zero colour on an
                          // inner span as unset, and the word showed through.
                          : { color: colors.surface2, backgroundColor: colors.surface2 }
                        : undefined
                    }
                  >
                    {w}{i < q.words!.length - 1 ? ' ' : ''}
                  </Text>
                )
              })}
            </Text>
          ) : (
            <Text style={[s.verse, verseStyle]}>{q.prompt}</Text>
          )}
          {/* In the ayah test the place would give the answer away. */}
          {mode !== 'ayah' ? (
            <Text style={[s.place, { color: colors.quranOrnament }]}>
              سورة {q.ayah.surahName} · الآية {toArabicNum(q.ayah.numberInSurah)}
            </Text>
          ) : null}
        </View>

        {/* listening */}
        {mode === 'listen' ? (
          <>
            <BigButton
              label={playState === 'loading' ? 'جارٍ التحميل…' : shown ? 'استمع مرة أخرى' : 'استمع للشيخ الحصري'}
              icon={playState === 'loading' ? 'clock' : 'headphones'}
              onPress={() => void hear()}
            />
            {hearFailed ? (
              <Text style={[s.note, { color: colors.error, marginTop: 0 }]}>
                تعذّر تشغيل التلاوة — تحتاج اتصالًا بالإنترنت.
              </Text>
            ) : null}
          </>
        ) : null}

        {/* the answer */}
        {mode === 'ayah' || mode === 'tafsir' ? (
          shown ? (
            <SurfaceCard padding={18}>
              <Text style={[s.answerLabel, { color: colors.primary }]}>الإجابة</Text>
              {mode === 'tafsir' ? (
                tafsirLoading || tafsir == null ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  // forceRTL swaps the sides: 'left' lines Arabic up on the right.
                  <Text style={[s.tafsir, { color: colors.textPrimary }]}>{tafsir}</Text>
                )
              ) : (
                <>
                  <Text style={[s.verse, verseStyle]}>{q.answer}</Text>
                  <Text style={[s.place, { color: colors.textSecondary }]}>
                    سورة {q.ayah.surahName} · الآية {toArabicNum(q.ayah.numberInSurah)}
                  </Text>
                </>
              )}
            </SurfaceCard>
          ) : null
        ) : null}

        {!shown && mode !== 'listen' ? (
          <BigButton label="اكشف الإجابة" icon="search" onPress={() => setShown(true)} />
        ) : null}

        {/* self-marking */}
        {shown || mode === 'listen' ? (
          <>
            <Text style={[s.ask, { color: colors.textSecondary, fontSize: T.body }]}>
              {mode === 'listen' ? 'كيف كانت قراءتك؟' : 'هل أصبت؟'}
            </Text>
            <View style={s.row}>
              <MarkButton
                label={mode === 'listen' ? 'صحيحة' : 'عرفتها'}
                icon="check"
                tint={colors.success}
                onPress={() => answer(true)}
              />
              <MarkButton
                label={mode === 'listen' ? 'فيها خطأ' : 'لم أعرفها'}
                icon="x"
                tint={colors.error}
                onPress={() => answer(false)}
              />
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  )
}

// ── pieces ───────────────────────────────────────────────────────────────

function StepTitle({ n, title }: { n: number; title: string }) {
  const { colors } = useTokens()
  return (
    <View style={s.stepTitle}>
      <View style={[s.stepNum, { backgroundColor: alpha(colors.primary, 0.14) }]}>
        <Text style={[s.stepNumText, { color: colors.primary }]}>{toArabicNum(n)}</Text>
      </View>
      <Text style={[s.stepText, { color: colors.textPrimary }]}>{title}</Text>
    </View>
  )
}

/** A choice chip; the chosen one is washed, not filled, to leave gold to the start button. */
function Choice({
  label, active, onPress, grow = false, tile = false,
}: {
  label: string
  active: boolean
  onPress: () => void
  grow?: boolean
  tile?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale
      onPress={onPress}
      haptic="Light"
      scaleTo={0.94}
      style={grow ? s.flex : undefined}
    >
      <View
        style={[
          tile ? s.tile : s.choice,
          {
            backgroundColor: active ? alpha(colors.primary, 0.14) : alpha(colors.textSecondary, 0.08),
            borderColor: active ? alpha(colors.primary, 0.5) : 'transparent',
            borderRadius: radius.md,
          },
        ]}
      >
        <Text
          style={[
            tile ? s.tileText : s.choiceText,
            { color: active ? colors.primary : colors.textSecondary },
          ]}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

function BigButton({
  label, icon, onPress, primary = false,
}: {
  label: string
  icon: IconName
  onPress: () => void
  primary?: boolean
}) {
  const { colors, radius } = useTokens()
  const fg = primary ? colors.textOnPrimary : colors.textPrimary
  return (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.97}>
      <View
        style={[
          s.big,
          {
            backgroundColor: primary ? colors.primary : colors.surface,
            borderColor: primary ? colors.primary : colors.borderControl,
            borderRadius: radius.lg,
          },
        ]}
      >
        <Icon name={icon} size={20} color={fg} />
        <Text style={[s.bigText, { color: fg }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

function MarkButton({
  label, icon, tint, onPress,
}: {
  label: string
  icon: IconName
  tint: string
  onPress: () => void
}) {
  const { radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.95} style={s.flex}>
      <View
        style={[
          s.mark,
          { backgroundColor: alpha(tint, 0.12), borderColor: tint, borderRadius: radius.lg },
        ]}
      >
        <Icon name={icon} size={20} color={tint} />
        <Text style={[s.bigText, { color: tint }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },

  stepTitle: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  segTrack: { flexDirection: 'row', padding: 4, gap: 4 },
  seg: { minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: T.body, fontWeight: '700' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: T.caption, fontWeight: '800' },
  stepText: { fontSize: T.body, fontWeight: '700' },
  subTitle: { fontSize: T.body, fontWeight: '700', marginTop: 16, marginBottom: 10 },

  choice: {
    minHeight: 40,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  choiceText: { fontSize: T.body, fontWeight: '700' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: 46,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tileText: { fontSize: T.body, fontWeight: '700' },

  note: { fontSize: T.caption, marginTop: 10, textAlign: 'center', lineHeight: 18, opacity: 0.85 },

  modes: { gap: 8 },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  modeIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontSize: T.body, fontWeight: '700', textAlign: 'left' },
  modeHint: { fontSize: T.caption, marginTop: 2, lineHeight: 18, textAlign: 'left' },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 8, height: 8, borderRadius: 4 },

  summary: { fontSize: T.body, textAlign: 'center', marginTop: 2 },

  big: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  bigText: { fontSize: T.bodyLarge, fontWeight: '700' },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 10,
    borderWidth: 1.5,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loading: { fontSize: T.body },

  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  progressText: { fontSize: T.subtitle, fontWeight: '800', minWidth: 64, textAlign: 'center' },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },

  ask: { fontSize: T.subtitle, fontWeight: '700', textAlign: 'center' },

  paper: { padding: 20, borderWidth: 1 },
  verse: { textAlign: 'center', writingDirection: 'rtl' },
  place: { fontSize: T.body, textAlign: 'center', marginTop: 12 },

  answerLabel: { fontSize: T.body, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  tafsir: { fontSize: T.bodyLarge, lineHeight: 30, textAlign: 'left', writingDirection: 'rtl' },

  scoreWrap: { alignItems: 'center', gap: 8 },
  score: { fontSize: T.display, fontWeight: '800' },
  verdict: { fontSize: T.bodyLarge, fontWeight: '600', textAlign: 'center' },

  missRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  missText: { flex: 1, fontSize: T.body, textAlign: 'left' },
})
