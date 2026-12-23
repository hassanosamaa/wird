import React, { useMemo, useState } from 'react'
import { Dimensions, Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated'
import { Screen, ScreenHeader, EmptyState } from '@/components/ui'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { IconName } from '@/components/Icons'
import { BOOK_PT, VINTAGE_FONTS, bookPx } from '@/theme/vintage'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { quizFor, shuffled, useSeerahGate, useSeerahQuiz, type QuizItem } from '@/seerahQuiz'
import { useSeerahVideos } from '@/seerahVideos'
import { progressOf, useUnlocks } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'

const SEERAH_COVER = require('../../assets/seerah.jpg')
const SCREEN = Dimensions.get('screen')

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
  // On the seerah's own picture, dark whatever the app's look, so the glass
  // and the white words over it read the same in both themes.
  return (
    <ThemeScope mode="dark">
      <QuizBody />
    </ThemeScope>
  )
}

/** The seerah's picture behind the whole page, softened and dimmed under the glass. */
function QuizBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={SEERAH_COVER}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, width: '100%', height: '100%', minWidth: SCREEN.width, minHeight: SCREEN.height }}
        resizeMode="cover"
        blurRadius={2}
      />
      <LinearGradient
        colors={['rgba(10,8,6,0.74)', 'rgba(10,8,6,0.62)', 'rgba(10,8,6,0.82)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

/** A glass card over the picture: a see-through fill, a pale edge, a shine along the top. */
function GlassPane({ children, tint, style }: { children: React.ReactNode; tint?: string; style?: object }) {
  const { radius } = useTokens()
  const glass = useGlass(tint)
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  return (
    <View style={[{ borderRadius: radius.xl, borderWidth: hair, borderColor: glass.border, overflow: 'hidden', padding: 18 }, style]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      {children}
    </View>
  )
}

/** A button on the glass: the main one gold, the rest clear glass. */
function GlassButton({ label, onPress, icon, solid = false }: { label: string; onPress: () => void; icon?: IconName; solid?: boolean }) {
  const { colors, radius } = useTokens()
  const glass = useGlass()
  const fg = solid ? colors.textOnPrimary : colors.textPrimary
  return (
    <PressableScale onPress={onPress} haptic={solid ? 'Medium' : 'Light'} scaleTo={0.97}>
      <View
        style={[
          qs.btn,
          {
            borderRadius: radius.full,
            backgroundColor: solid ? colors.primary : 'transparent',
            borderColor: solid ? colors.primary : glass.border,
          },
        ]}
      >
        {solid ? null : <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.full} />}
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <Text style={[qs.btnTxt, { color: fg }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const qs = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 50, paddingHorizontal: 18, borderWidth: 1, overflow: 'hidden',
  },
  btnTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15.5 },
})

function QuizBody() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const items = quizFor(index)
  const router = useRouter()
  const { colors, spacing, radius } = useTokens()
  const insets = useSafeAreaInsets()
  // A chapter still shut has no questions to sit yet: on to the ones before it.
  useSeerahGate(index)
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
    // The book's quiz type: the question in Cairo Bold, the options in Amiri.
    question: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: bookPx(BOOK_PT.quizQuestion), lineHeight: Math.round(bookPx(BOOK_PT.quizQuestion) * 1.7), color: '#FFFFFF', textAlign: 'left' },
    rightAnswer: { fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 19, lineHeight: 32, color: '#FFFFFF', textAlign: 'left', marginTop: 4 },
    meta: { fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
    options: { gap: spacing.sm + 2 },
    option: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2,
      paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.sm + 4,
      borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden',
    },
    badge: { width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
    badgeTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 13 },
    optionTxt: { flex: 1, fontFamily: VINTAGE_FONTS.amiri, fontSize: bookPx(BOOK_PT.quizOption), lineHeight: Math.round(bookPx(BOOK_PT.quizOption) * 1.6), color: colors.textPrimary, textAlign: 'left' },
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
      <Screen pattern={false} safeTop={false} backdrop={<QuizBackdrop />}>
        <View style={{ paddingTop: insets.top }}><ScreenHeader title={SEERAH_TITLE} /></View>
        <EmptyState icon="book" title="مفيش أسئلة للباب ده لسه" />
      </Screen>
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
    <Screen pattern={false} safeTop={false} backdrop={<QuizBackdrop />}>
      <View style={{ paddingTop: insets.top }}><ScreenHeader title="الأسئلة" subtitle={chapter.title} /></View>
      <ScrollView contentContainerStyle={st.body} showsVerticalScrollIndicator={false}>
        {done ? (
          <Animated.View entering={reduced ? undefined : FadeIn.duration(260)}>
            <GlassPane>
              <View style={st.resultBody}>
                <View style={[st.resultMark, { borderColor: allRight ? colors.success : colors.primary }]}>
                  <Icon name={allRight ? 'check' : 'repeat'} size={34} color={allRight ? colors.success : colors.primary} />
                </View>
                <Text style={st.resultTitle}>{allRight ? 'برافو عليك!' : 'قرّبت!'}</Text>
                <Text style={st.resultTxt}>
                  {allRight
                    ? `جاوبت الـ${ar(total)} سؤال كلهم صح.`
                    : `جاوبت ${ar(total - missed)} من ${ar(total)} صح.\nارجع للباب وجرّب تاني لحد ما تجاوبهم كلهم صح.`}
                </Text>
                {allRight && next !== null ? (
                  <Text style={[st.resultTxt, { color: colors.primary }]}>الباب اللي بعده {ar(next + 1)}: «{SEERAH[next].title}»</Text>
                ) : null}
              </View>
            </GlassPane>
            <View style={[st.actions, { marginTop: spacing.md }]}>
              {allRight ? (
                <>
                  {next !== null ? (
                    <GlassButton solid icon="arrowLeft" label={`الباب ${ar(next + 1)}`} onPress={() => router.replace(chapterRoute(next) as never)} />
                  ) : null}
                  <GlassButton label="رجوع للسيرة" onPress={() => router.back()} />
                </>
              ) : (
                <>
                  <GlassButton solid icon="repeat" label="جرّب الأسئلة تاني" onPress={again} />
                  <GlassButton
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

            <GlassPane>
              <Text style={st.question}>{cur.item.q}</Text>
            </GlassPane>

            <View style={st.options}>
              {cur.options.map((opt, k) => {
                const isRight = answered && k === cur.right
                const isWrong = answered && k === picked && !right
                const edge = isRight ? colors.success : isWrong ? colors.error : alpha('#FFFFFF', 0.28)
                const ground = isRight ? alpha(colors.success, 0.22) : isWrong ? alpha(colors.error, 0.22) : alpha(colors.bgFrom, 0.42)
                return (
                  <PressableScale key={`${at}-${k}`} onPress={() => pick(k)} disabled={answered} haptic="Light" scaleTo={0.98}>
                    <View
                      style={[st.option, { borderColor: edge, backgroundColor: ground, opacity: answered && !isRight && !isWrong ? 0.55 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={opt}
                      accessibilityState={{ disabled: answered, selected: k === picked }}
                    >
                      <LinearGradient
                        colors={[alpha('#FFFFFF', 0.08), 'transparent']}
                        style={[StyleSheet.absoluteFill, { height: 40 }]}
                        pointerEvents="none"
                      />
                      <View style={[st.badge, { backgroundColor: isRight ? colors.success : isWrong ? colors.error : 'transparent', borderWidth: isRight || isWrong ? 0 : 1, borderColor: alpha(colors.primary, 0.6) }]}>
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
                <GlassPane tint={right ? colors.success : colors.error}>
                  <Text style={[st.verdict, { color: right ? colors.success : colors.error }]}>
                    {right ? 'إجابة صح ✓' : 'لأ، الإجابة الصح:'}
                  </Text>
                  {!right ? <Text style={st.rightAnswer}>{cur.options[cur.right]}</Text> : null}
                  {cur.item.note ? <Text style={[st.note, { marginTop: 6 }]}>{cur.item.note}</Text> : null}
                </GlassPane>
                <GlassButton solid label={at + 1 < total ? 'السؤال اللي بعده' : 'النتيجة'} onPress={advance} />
              </Animated.View>
            ) : null}

            <Text style={st.meta}>الباب {ar(index + 1)} · {chapter.title}</Text>
          </>
        )}
      </ScrollView>
    </Screen>
  )
}
