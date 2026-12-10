import React, { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated'
import { BookScreen, BookPaper, BookHeading, BookMeta, VintageButton } from '@/components/BookScreen'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { VINTAGE_FONTS } from '@/theme/vintage'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { quizFor, shuffled, useSeerahQuiz, type QuizItem } from '@/seerahQuiz'
import { useSeerahVideos } from '@/seerahVideos'
import { progressOf, useUnlocks } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** One question as asked: its options in a fresh order, and where the right one fell. */
interface Asked { item: QuizItem; options: string[]; right: number }

function deal(items: QuizItem[]): Asked[] {
  return shuffled(items).map((item) => {
    const order = shuffled(item.options.map((_, i) => i))
    return { item, options: order.map((i) => item.options[i]), right: order.indexOf(item.answer) }
  })
}

/** Marks the chapter done, once, as the end of its video does. */
function markDone(index: number) {
  const day = index + 1
  useUnlocks.getState().ensureStarted(SEERAH_KEY)
  if (progressOf(useUnlocks.getState(), SEERAH_KEY, SEERAH.length).marks[day] == null) {
    toggleItem(SEERAH_KEY, SEERAH_KEY, day, SEERAH.length)
  }
}

/**
 * «الأسئلة» after a chapter: one question at a time, on the reading paper.
 * A pick is told right or wrong at once, with the right answer from the
 * chapter under it. Every one right opens the next chapter; a single miss
 * means another go, in a new order, or the video again first.
 */
export default function SeerahQuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const items = quizFor(index)
  const router = useRouter()
  const { colors, spacing, radius } = useTokens()
  const reduced = useReducedMotion()
  const pass = useSeerahQuiz((s) => s.pass)
  const videos = useSeerahVideos((s) => s.videos)

  const [asked, setAsked] = useState(() => (items ? deal(items) : []))
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [missed, setMissed] = useState(0)
  const [done, setDone] = useState(false)

  const st = useMemo(() => StyleSheet.create({
    body: { paddingHorizontal: spacing.md, paddingBottom: 200, gap: spacing.md },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    count: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14, color: colors.textSecondary, textAlign: 'left' },
    dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, flexShrink: 1, justifyContent: 'flex-end' },
    dot: { width: 8, height: 8, borderRadius: radius.full },
    question: { fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 22, lineHeight: 38, color: colors.textPrimary, textAlign: 'left' },
    options: { gap: spacing.sm + 2 },
    option: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2,
      paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.sm + 4,
      borderRadius: radius.lg, borderWidth: 1.5,
    },
    badge: { width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
    badgeTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 13 },
    optionTxt: { flex: 1, fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 15.5, lineHeight: 26, color: colors.textPrimary, textAlign: 'left' },
    verdict: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 16, textAlign: 'left' },
    note: { fontFamily: VINTAGE_FONTS.amiri, fontSize: 17, lineHeight: 30, color: colors.textPrimary, textAlign: 'left' },
    after: { gap: spacing.sm + 4 },
    resultBody: { alignItems: 'center', gap: spacing.sm + 4, paddingVertical: spacing.sm },
    resultMark: { width: 72, height: 72, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
    resultTitle: { fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 26, lineHeight: 42, color: colors.primary, textAlign: 'center' },
    resultTxt: { fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 15.5, lineHeight: 27, color: colors.textPrimary, textAlign: 'center' },
    actions: { gap: spacing.sm + 2 },
  }), [colors, spacing, radius])

  const chapter = SEERAH[index]
  if (!chapter || !items) {
    return (
      <BookScreen>
        <ScreenHeader title={SEERAH_TITLE} />
        <EmptyState icon="book" title="مفيش أسئلة للباب ده لسه" />
      </BookScreen>
    )
  }

  const total = asked.length
  const cur = asked[at]
  const answered = picked !== null
  const right = answered && picked === cur.right
  const allRight = missed === 0
  const next = index + 1 < SEERAH.length ? index + 1 : null
  const hasVideo = !!videos[String(index + 1)]
  const chapterRoute = (k: number) => (videos[String(k + 1)] ? `/seerah/video?id=${k}` : `/seerah/${k}`)

  const pick = (k: number) => {
    if (answered) return
    setPicked(k)
    if (k === cur.right) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else {
      setMissed((m) => m + 1)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    }
  }

  const advance = () => {
    if (at + 1 < total) {
      setAt(at + 1)
      setPicked(null)
      return
    }
    // The last question: all right opens the next chapter.
    if (missed === 0) {
      pass(index)
      markDone(index)
    }
    setDone(true)
  }

  const again = () => {
    setAsked(deal(items))
    setAt(0)
    setPicked(null)
    setMissed(0)
    setDone(false)
  }

  return (
    <BookScreen>
      <ScreenHeader title="الأسئلة" subtitle={chapter.title} />
      <ScrollView contentContainerStyle={st.body} showsVerticalScrollIndicator={false}>
        {done ? (
          <Animated.View entering={reduced ? undefined : FadeIn.duration(260)}>
            <BookPaper>
              <View style={st.resultBody}>
                <View style={[st.resultMark, { borderColor: allRight ? colors.success : colors.primary }]}>
                  <Icon name={allRight ? 'check' : 'repeat'} size={34} color={allRight ? colors.success : colors.primary} />
                </View>
                <Text style={st.resultTitle}>{allRight ? 'برافو عليك!' : 'قرّبت!'}</Text>
                <Text style={st.resultTxt}>
                  {allRight
                    ? `جاوبت الـ${ar(total)} سؤال كلهم صح.`
                    : `جاوبت ${ar(total - missed)} من ${ar(total)} صح.\nلازم كل الأسئلة تبقى صح عشان يتفتح الباب اللي بعده.`}
                </Text>
                {allRight && next !== null ? (
                  <Text style={[st.resultTxt, { color: colors.primary }]}>اتفتح الباب {ar(next + 1)}: «{SEERAH[next].title}»</Text>
                ) : null}
              </View>
            </BookPaper>
            <View style={[st.actions, { marginTop: spacing.md }]}>
              {allRight ? (
                <>
                  {next !== null ? (
                    <VintageButton solid icon="arrowLeft" label={`الباب ${ar(next + 1)}`} onPress={() => router.replace(chapterRoute(next) as never)} />
                  ) : null}
                  <VintageButton label="رجوع للسيرة" onPress={() => router.back()} />
                </>
              ) : (
                <>
                  <VintageButton solid icon="repeat" label="جرّب الأسئلة تاني" onPress={again} />
                  <VintageButton
                    icon={hasVideo ? 'play' : 'book'}
                    label={hasVideo ? 'اتفرج على الفيديو تاني' : 'اقرا الباب تاني'}
                    onPress={() => router.replace(chapterRoute(index) as never)}
                  />
                </>
              )}
            </View>
          </Animated.View>
        ) : (
          <>
            {/* Where you are: the question's number, and a dot for each, filled once answered. */}
            <View style={st.top}>
              <Text style={st.count}>سؤال {ar(at + 1)} من {ar(total)}</Text>
              <View style={st.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {asked.map((_, k) => (
                  <View
                    key={k}
                    style={[st.dot, {
                      backgroundColor: k < at || (k === at && answered) ? colors.primary : 'transparent',
                      borderWidth: 1,
                      borderColor: k === at ? colors.primary : colors.borderStrong,
                      opacity: k <= at ? 1 : 0.6,
                    }]}
                  />
                ))}
              </View>
            </View>

            <BookPaper>
              <Text style={st.question}>{cur.item.q}</Text>
            </BookPaper>

            <View style={st.options}>
              {cur.options.map((opt, k) => {
                const isRight = answered && k === cur.right
                const isWrong = answered && k === picked && !right
                const edge = isRight ? colors.success : isWrong ? colors.error : colors.borderControl
                const ground = isRight || isWrong ? colors.surface2 : colors.surface
                return (
                  <PressableScale key={`${at}-${k}`} onPress={() => pick(k)} disabled={answered} haptic="Light" scaleTo={0.98}>
                    <View
                      style={[st.option, { borderColor: edge, backgroundColor: ground, opacity: answered && !isRight && !isWrong ? 0.55 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={opt}
                      accessibilityState={{ disabled: answered, selected: k === picked }}
                    >
                      <View style={[st.badge, { backgroundColor: isRight ? colors.success : isWrong ? colors.error : 'transparent', borderWidth: isRight || isWrong ? 0 : 1, borderColor: colors.borderControl }]}>
                        {isRight ? <Icon name="check" size={14} color={colors.textOnPrimary} />
                          : isWrong ? <Icon name="x" size={14} color={colors.textOnPrimary} />
                            : <Text style={[st.badgeTxt, { color: colors.primary }]}>{['أ', 'ب', 'ج', 'د', 'هـ'][k]}</Text>}
                      </View>
                      <Text style={st.optionTxt}>{opt}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>

            {answered ? (
              <Animated.View entering={reduced ? undefined : FadeIn.duration(220)} style={st.after}>
                <BookPaper>
                  <Text style={[st.verdict, { color: right ? colors.success : colors.error }]}>
                    {right ? 'إجابة صح ✓' : 'لأ، الإجابة الصح:'}
                  </Text>
                  {!right ? <BookHeading>{cur.options[cur.right]}</BookHeading> : null}
                  {cur.item.note ? <Text style={st.note}>{cur.item.note}</Text> : null}
                </BookPaper>
                <VintageButton solid label={at + 1 < total ? 'السؤال اللي بعده' : 'النتيجة'} onPress={advance} />
              </Animated.View>
            ) : null}

            <BookMeta center>الباب {ar(index + 1)} · {chapter.title}</BookMeta>
          </>
        )}
      </ScrollView>
    </BookScreen>
  )
}
