import React, { useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle, Defs, Mask, Path, Polygon, Rect } from 'react-native-svg'
import Animated, {
  Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler,
  useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SCI_DAY, SCI_FONTS } from '@/sciences/interactive'
import type { Journey } from '@/sciences/types'
import { toArabicNum } from '@/sciences'
import { useSciBook } from '@/sciences/useBook'
import { useChapterOpen } from '@/store/sciences'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { SciButton, rtl } from '@/components/sciences/SciParts'
import { Icon } from '@/components/Icons'

const NAVY = '#1E3A7A'
const BAR = '#121A33'
const GOLD = '#F2CF6E'
const CREAM = '#FBEFCF'
const STAGES = ['انظر', 'تفكّر', 'آمن', 'تدبّر'] as const

/**
 * A book's opening, read by scrolling. Every movement follows the scroll
 * and runs back when the reader scrolls up; each scene holds the screen
 * until its movement is done.
 *  أ) انظر — the night turns to day over the mountains, the ayah lights word by word.
 *  ب) تفكّر — a paragraph whose faint words come clear one after another.
 *  ج) آمن — six columns rise from the right, then the dome comes down.
 *  د) تدبّر — a question, and the way into the lesson.
 * With «تقليل الحركة» on, every scene is shown whole, at once.
 */
export default function JourneyScreen() {
  const { book, chapter: chapterId } = useLocalSearchParams<{ book: string; chapter?: string }>()
  const sci = useSciBook(String(book))
  const isOpen = useChapterOpen(String(book))
  const chapter = sci?.chapters.find((c) => c.id === chapterId) ?? sci?.chapters[0]
  // Only a chapter that is open and on the phone has its opening.
  const journey = chapter && isOpen(chapter.order) && !chapter.locked ? chapter.journey : undefined
  if (!journey) {
    return (
      <Screen>
        <ScreenHeader title="الافتتاح" />
        <EmptyState icon="book" title="هذا الباب ليس له افتتاح" />
      </Screen>
    )
  }
  return <JourneyContent book={String(book)} journey={journey} />
}

function JourneyContent({ book, journey }: { book: string; journey: Journey }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: W, height: H } = useWindowDimensions()
  const reduced = useReducedMotion()
  const y = useSharedValue(0)
  const scroller = useAnimatedRef<Animated.ScrollView>()
  const onScroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y })

  // Each scene's length of scroll: three screens to watch the sky, two to
  // read, three to build. Without motion, one screen each.
  const LA = reduced ? H : H * 3
  const LB = reduced ? H : H * 2
  const LC = reduced ? H : H * 3
  const B0 = LA
  const C0 = LA + LB
  const D0 = LA + LB + LC

  const [stage, setStage] = useState(0)
  useAnimatedReaction(
    () => (y.value < B0 - H / 2 ? 0 : y.value < C0 - H / 2 ? 1 : y.value < D0 - H / 2 ? 2 : 3),
    (v, prev) => { if (v !== prev) runOnJS(setStage)(v) },
  )

  const barW = W - 24
  const progress = useAnimatedStyle(() => ({
    width: interpolate(y.value, [0, D0], [0, barW], Extrapolation.CLAMP),
  }))

  const replay = () => scroller.current?.scrollTo({ y: 0, animated: !reduced })
  const toLesson = () => router.replace(`/sciences/${book}/${journey.firstLesson}` as never)

  return (
    <View style={[s.fill, { backgroundColor: SCI_DAY.bg }]}>
      <StatusBar style="light" />
      <Animated.ScrollView
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <Pinned y={y} start={0} len={LA} H={H}>
          <Look y={y} len={LA} H={H} W={W} reduced={reduced} look={journey.look} />
        </Pinned>
        <Pinned y={y} start={B0} len={LB} H={H}>
          <Think y={y} start={B0} len={LB} H={H} reduced={reduced} journey={journey} top={insets.top} />
        </Pinned>
        <Pinned y={y} start={C0} len={LC} H={H}>
          <Believe y={y} start={C0} len={LC} H={H} W={W} reduced={reduced} journey={journey} top={insets.top} />
        </Pinned>
        <View style={[s.reflect, { minHeight: H, paddingTop: insets.top + 120, paddingBottom: insets.bottom + 32 }]}>
          <Text style={[rtl, s.label, { color: SCI_DAY.primary }]}>وقفة تدبّر</Text>
          <Text style={[rtl, s.question, { color: SCI_DAY.text }]}>{journey.reflect}</Text>
          <View style={s.actions}>
            <SciButton label="تابع إلى الدرس" onPress={toLesson} />
            <SciButton kind="outline" label="أعد الرحلة" onPress={replay} />
          </View>
        </View>
      </Animated.ScrollView>

      {/* The bar over every scene: where you are, and how far. */}
      <View style={[s.bar, { top: insets.top + 8, width: barW, backgroundColor: BAR }]}>
        <Text style={[rtl, s.barTitle]} numberOfLines={1}>{journey.title}</Text>
        <Text style={s.barStage} accessibilityLiveRegion="polite">{STAGES[stage]}</Text>
        <SciButtonBare onPress={() => router.back()} />
        <Animated.View style={[s.barLine, progress]} />
      </View>
    </View>
  )
}

/** Close, on the dark bar. */
function SciButtonBare({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="إغلاق الافتتاح" style={s.close} hitSlop={4}>
      <Icon name="x" size={18} color="#E6E2D8" />
    </Pressable>
  )
}

/** Holds a scene on the screen while its stretch of scroll goes by. */
function Pinned({ y, start, len, H, children }: { y: SharedValue<number>; start: number; len: number; H: number; children: React.ReactNode }) {
  const pin = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.min(Math.max(y.value - start, 0), len - H) }],
  }))
  return (
    <View style={{ height: len, overflow: 'hidden' }}>
      <Animated.View style={[{ height: H }, pin]}>{children}</Animated.View>
    </View>
  )
}

/** A scene's progress, 0 to 1, from the scroll. Without motion, always done. */
function useProgress(y: SharedValue<number>, start: number, len: number, H: number, reduced: boolean) {
  return (v: number) => {
    'worklet'
    return reduced ? 1 : Math.min(Math.max((v - start) / Math.max(len - H, 1), 0), 1)
  }
}

/* ───────────────────────────── أ) انظر ───────────────────────────── */

function Look({ y, len, H, W, reduced, look }: { y: SharedValue<number>; len: number; H: number; W: number; reduced: boolean; look: Journey['look'] }) {
  const p = useProgress(y, 0, len, H, reduced)
  const groundTop = Math.round(H * 0.5)
  const hillsH = Math.round(H * 0.2)
  const stars = useMemo(() => {
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    return Array.from({ length: 40 }, () => ({ x: rnd() * W, y: 60 + rnd() * (groundTop - 160), r: 1 + rnd() * 1.6 }))
  }, [W, groundTop])

  const dawn = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0.12, 0.35, 0.62], [0, 1, 0], Extrapolation.CLAMP) }))
  const day = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0.4, 0.66], [0, 1], Extrapolation.CLAMP) }))
  const dayHills = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0.4, 0.66], [0, 1], Extrapolation.CLAMP) }))
  const starsA = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0, 0.35], [1, 0], Extrapolation.CLAMP) }))
  const head = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0, 0.1], [1, 0], Extrapolation.CLAMP) }))
  const moon = useAnimatedStyle(() => ({
    opacity: interpolate(p(y.value), [0, 0.38], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(p(y.value), [0, 0.4], [0, H * 0.16], Extrapolation.CLAMP) }],
  }))
  const sun = useAnimatedStyle(() => ({
    opacity: interpolate(p(y.value), [0.14, 0.24], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(p(y.value), [0.18, 0.66], [groundTop - hillsH * 0.4, H * 0.14], Extrapolation.CLAMP) }],
  }))
  const end = (a: number, b: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [a, b], [0, 1], Extrapolation.CLAMP) }))
  const refA = end(0.84, 0.88)
  const lineA = end(0.88, 0.94)
  const arrow = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0, 0.06], [1, 0], Extrapolation.CLAMP) }))

  const words = look?.words ?? []
  const n = Math.max(words.length, 1)
  // A long tafsir in a smaller face, so the ground holds it.
  const long = (look?.line.length ?? 0) > 240
  return (
    <View style={s.fill}>
      <LinearGradient colors={['#0B1430', '#1B2550']} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, dawn]}>
        <LinearGradient colors={['#3B3F75', '#E59A6A']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, day]}>
        <LinearGradient colors={['#5D9BD3', '#CFE3F0']} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, starsA]} pointerEvents="none">
        {stars.map((st, i) => (
          <View key={i} style={{ position: 'absolute', left: st.x, top: st.y, width: st.r, height: st.r, borderRadius: st.r, backgroundColor: '#FFF8E6' }} />
        ))}
      </Animated.View>

      <Animated.View style={[s.lookHead, { top: H * 0.13 }, head]}>
        <Text style={s.lookTitle}>ارفع بصرك</Text>
        <Text style={s.lookSub}>مرّر ببطء، وراقب السماء</Text>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', top: groundTop - hillsH - 40, left: W * 0.12 }, moon]} pointerEvents="none">
        <Svg width={56} height={56} viewBox="0 0 64 64">
          <Defs>
            <Mask id="crescent">
              <Rect width="64" height="64" fill="#fff" />
              <Circle cx="44" cy="24" r="24" fill="#000" />
            </Mask>
          </Defs>
          <Circle cx="32" cy="32" r="26" fill="#F3E6B8" mask="url(#crescent)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', top: 0, left: W / 2 - 60, width: 120, height: 120 }, sun]} pointerEvents="none">
        <View style={s.halo} />
        <View style={s.sun} />
      </Animated.View>

      {/* Mountains and ground: the night's, and the day's over them. */}
      <Hills W={W} top={groundTop - hillsH} h={hillsH} far="#2A3263" wave="#151B38" ground="#11162E" />
      <Animated.View style={[StyleSheet.absoluteFill, dayHills]} pointerEvents="none">
        <Hills W={W} top={groundTop - hillsH} h={hillsH} far="#6F93B0" wave="#24546A" ground="#1E4A5E" />
      </Animated.View>

      <View style={[s.ground, { top: groundTop + 24 }]}>
        <View style={s.ayah} accessible accessibilityLabel={words.join(' ')}>
          <Text style={s.ayahWord}>﴿</Text>
          {words.map((w, i) => (
            <LitWord key={i} y={y} p={p} from={0.44 + (i * 0.38) / n} to={0.44 + ((i + 1) * 0.38) / n} style={s.ayahWord}>
              {w}
            </LitWord>
          ))}
          <Text style={s.ayahWord}>﴾</Text>
        </View>
        <Animated.Text style={[s.ayahRef, refA]}>{look?.reference}</Animated.Text>
        <Animated.View style={[s.tafsir, lineA]}>
          {look?.lineSource ? <Text style={s.tafsirLabel}>{look.lineSource}</Text> : null}
          <Text style={[s.ayahLine, long && s.ayahLineLong]}>{look?.line}</Text>
        </Animated.View>
      </View>

      <Animated.View style={[s.arrow, arrow]} pointerEvents="none">
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d="M12 4v15M6 13l6 6 6-6" stroke="#E6E2D8" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  )
}

function Hills({ W, top, h, far, wave, ground }: { W: number; top: number; h: number; far: string; wave: string; ground: string }) {
  const pts = [0, 0.55, 0.1, 0.45, 0.22, 0.2, 0.36, 0.5, 0.5, 0.05, 0.64, 0.45, 0.78, 0.25, 0.9, 0.5, 1, 0.35]
  const peaks = pts.reduce<string[]>((a, v, i) => (i % 2 ? a : [...a, `${(v * W).toFixed(0)},${(pts[i + 1] * h).toFixed(0)}`]), [])
  return (
    <View style={[StyleSheet.absoluteFill]} pointerEvents="none">
      <Svg width={W} height={h + 2} style={{ position: 'absolute', top, left: 0 }}>
        <Polygon points={`0,${h} ${peaks.join(' ')} ${W},${h}`} fill={far} />
        <Path d={`M0 ${h * 0.82} C ${W * 0.25} ${h * 0.62}, ${W * 0.55} ${h * 0.95}, ${W} ${h * 0.72} L ${W} ${h + 2} L 0 ${h + 2} Z`} fill={wave} />
      </Svg>
      <View style={{ position: 'absolute', top: top + h, left: 0, right: 0, bottom: 0, backgroundColor: ground }} />
      <View style={{ position: 'absolute', top: top + h - 1, left: 0, right: 0, height: 3, backgroundColor: wave }} />
    </View>
  )
}

/** A word that comes clear as the scroll passes its stretch. */
function LitWord({
  y, p, from, to, style, children,
}: { y: SharedValue<number>; p: (v: number) => number; from: number; to: number; style: object; children: string }) {
  const a = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [from, to], [0.2, 1], Extrapolation.CLAMP) }))
  return <Animated.Text style={[style, a]}>{children + ' '}</Animated.Text>
}

/* ───────────────────────────── ب) تفكّر ───────────────────────────── */

function Think({ y, start, len, H, reduced, journey, top }: { y: SharedValue<number>; start: number; len: number; H: number; reduced: boolean; journey: Journey; top: number }) {
  const p = useProgress(y, start, len, H, reduced)
  const words = journey.think.text.split(' ')
  const n = words.length
  return (
    <View style={[s.fill, s.think, { backgroundColor: SCI_DAY.bg, paddingTop: top + 110 }]}>
      <Text style={[rtl, s.thinkTitle]}>{journey.think.title}</Text>
      <View style={s.thinkText}>
        {words.map((w, i) => (
          <LitWord key={i} y={y} p={p} from={(i / n) * 0.9} to={((i + 1.6) / n) * 0.9} style={s.thinkWord}>
            {w}
          </LitWord>
        ))}
      </View>
    </View>
  )
}

/* ───────────────────────────── ج) آمن ───────────────────────────── */

function Believe({
  y, start, len, H, W, reduced, journey, top,
}: { y: SharedValue<number>; start: number; len: number; H: number; W: number; reduced: boolean; journey: Journey; top: number }) {
  const p = useProgress(y, start, len, H, reduced)
  const pillars = journey.believe.pillars
  const step = 0.78 / pillars.length
  // Which pillar the words below speak of: −1 before the first, 6 when built.
  const [cur, setCur] = useState(reduced ? pillars.length : -1)
  useAnimatedReaction(
    () => {
      const v = p(y.value)
      if (v >= 0.84) return pillars.length
      return v < 0.02 ? -1 : Math.min(Math.floor(v / step), pillars.length - 1)
    },
    (v, prev) => { if (v !== prev) runOnJS(setCur)(v) },
  )
  const houseW = Math.min(W - 40, 340)
  const colGap = 6
  const colW = (houseW - 8 - colGap * (pillars.length - 1)) / pillars.length
  const colH = Math.round(H * 0.2)
  const dome = useAnimatedStyle(() => ({
    opacity: interpolate(p(y.value), [0.8, 0.88], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(p(y.value), [0.8, 0.9], [-50, 0], Extrapolation.CLAMP) }],
  }))
  const roof = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [0.8, 0.86], [0.25, 1], Extrapolation.CLAMP) }))

  const done = cur >= pillars.length
  const pl = cur >= 0 && !done ? pillars[cur] : null
  return (
    <View style={[s.fill, s.believe, { backgroundColor: NAVY, paddingTop: top + 84 }]}>
      <Text style={s.believeTitle}>{journey.believe.title}</Text>
      <View style={{ width: houseW, alignItems: 'center' }} accessible accessibilityLabel={`بناء أركان الإيمان: ${done ? 'اكتمل' : `${toArabicNum(Math.max(cur + 1, 0))} من ${toArabicNum(pillars.length)}`}`}>
        <View style={{ width: houseW * 0.5, height: houseW * 0.32 }}>
          <Svg width="100%" height="100%" viewBox="0 0 160 110" style={StyleSheet.absoluteFill}>
            <Path d="M8 110 C8 70 62 62 80 4 C98 62 152 70 152 110 Z" fill="none" stroke="rgba(242,207,110,0.45)" strokeWidth={1.5} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, dome]}>
            <Svg width="100%" height="100%" viewBox="0 0 160 110">
              <Path d="M8 110 C8 70 62 62 80 4 C98 62 152 70 152 110 Z" fill={GOLD} />
            </Svg>
          </Animated.View>
        </View>
        <Animated.View style={[s.roof, { width: houseW }, roof]} />
        <View style={[s.cols, { width: houseW - 8, height: colH, gap: colGap }]}>
          {pillars.map((c, i) => (
            <Column key={i} y={y} p={p} from={i * step} to={(i + 0.85) * step} w={colW} h={colH} fill={i % 2 ? CREAM : GOLD} label={c.short} big={pillars.length <= 4} />
          ))}
        </View>
        <View style={[s.base, { width: houseW }]} />
      </View>

      <View style={s.pillarText} accessibilityLiveRegion="polite">
        {done ? (
          <>
            <Text style={s.pillarName}>اكتمل البناء</Text>
            <Text style={s.pillarLine}>{journey.believe.done}</Text>
            {journey.believe.doneSource ? <Text style={s.pillarMeta}>{journey.believe.doneSource}</Text> : null}
          </>
        ) : pl ? (
          <>
            <Text style={s.pillarName}>{pl.name}</Text>
            <Text style={s.pillarLine}>{pl.line}</Text>
            <Text style={s.pillarMeta}>{toArabicNum(cur + 1)} من {toArabicNum(pillars.length)}</Text>
          </>
        ) : (
          <>
            <Text style={s.pillarName}>واصل التمرير</Text>
            <Text style={s.pillarLine}>مع كل خطوة يرتفع عمود.</Text>
          </>
        )}
      </View>
    </View>
  )
}

function Column({
  y, p, from, to, w, h, fill, label, big,
}: { y: SharedValue<number>; p: (v: number) => number; from: number; to: number; w: number; h: number; fill: string; label: string; big: boolean }) {
  const rise = useAnimatedStyle(() => ({ height: interpolate(p(y.value), [from, to], [0, h], Extrapolation.CLAMP) }))
  const name = useAnimatedStyle(() => ({ opacity: interpolate(p(y.value), [to - (to - from) * 0.3, to], [0, 1], Extrapolation.CLAMP) }))
  return (
    <View style={[s.col, { width: w, height: h }]}>
      <Animated.View style={[s.colFill, { backgroundColor: fill }, rise]} />
      <Animated.Text style={[s.colLabel, big && s.colLabelBig, name]} numberOfLines={3}>{label}</Animated.Text>
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  bar: {
    position: 'absolute', alignSelf: 'center', height: 46, borderRadius: 23, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', paddingStart: 18, paddingEnd: 4, gap: 8,
  },
  barTitle: { flex: 1, color: '#FFFFFF', fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  barStage: { color: '#B3B4B8', fontFamily: SCI_FONTS.ui, fontSize: 12 },
  barLine: { position: 'absolute', bottom: 0, start: 0, height: 3, backgroundColor: GOLD },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  lookHead: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
  lookTitle: { color: '#FFFFFF', fontFamily: SCI_FONTS.bodyBold, fontSize: 36, lineHeight: 56 },
  lookSub: { color: '#D8D4C8', fontFamily: SCI_FONTS.ui, fontSize: 14 },
  halo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(247,214,120,0.3)' },
  sun: { position: 'absolute', top: 20, left: 20, width: 80, height: 80, borderRadius: 40, backgroundColor: '#F8D36F' },
  ground: { position: 'absolute', left: 24, right: 24, alignItems: 'center', gap: 12 },
  ayah: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  ayahWord: { color: '#F6EBCB', fontFamily: SCI_FONTS.quran, fontSize: 25, lineHeight: 52 },
  ayahRef: { color: '#CFC9BA', fontFamily: SCI_FONTS.ui, fontSize: 13 },
  ayahLine: { color: '#E6E2D8', fontFamily: SCI_FONTS.ui, fontSize: 14, lineHeight: 25, textAlign: 'center', writingDirection: 'rtl' },
  ayahLineLong: { fontSize: 12.5, lineHeight: 21 },
  tafsir: { alignItems: 'center', gap: 2 },
  tafsirLabel: { color: GOLD, fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  arrow: { position: 'absolute', bottom: 48, alignSelf: 'center' },
  think: { paddingHorizontal: 26, gap: 18 },
  thinkTitle: { color: SCI_DAY.primary, fontFamily: SCI_FONTS.bodyBold, fontSize: 26, lineHeight: 44 },
  thinkText: { flexDirection: 'row', flexWrap: 'wrap' },
  thinkWord: { color: SCI_DAY.text, fontFamily: SCI_FONTS.body, fontSize: 25, lineHeight: 50 },
  believe: { alignItems: 'center', paddingHorizontal: 20, gap: 18 },
  believeTitle: { color: '#FFFFFF', fontFamily: SCI_FONTS.bodyBold, fontSize: 24, lineHeight: 40, textAlign: 'center', writingDirection: 'rtl' },
  roof: { height: 16, borderRadius: 3, backgroundColor: CREAM, marginTop: -1 },
  cols: { flexDirection: 'row', marginTop: 4 },
  col: { borderWidth: 1, borderColor: 'rgba(242,207,110,0.45)', borderRadius: 2, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  colFill: { position: 'absolute', bottom: 0, start: 0, end: 0 },
  colLabel: { color: NAVY, fontFamily: SCI_FONTS.uiBold, fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 2 },
  colLabelBig: { fontSize: 14, lineHeight: 21 },
  base: { height: 14, borderRadius: 3, backgroundColor: CREAM, marginTop: 4 },
  pillarText: { alignItems: 'center', gap: 6, minHeight: 120 },
  pillarName: { color: GOLD, fontFamily: SCI_FONTS.bodyBold, fontSize: 28, lineHeight: 46, textAlign: 'center' },
  pillarLine: { color: '#E6E2D8', fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 26, textAlign: 'center', writingDirection: 'rtl' },
  pillarMeta: { color: '#AFC0E8', fontFamily: SCI_FONTS.ui, fontSize: 12 },
  reflect: { backgroundColor: SCI_DAY.bg, paddingHorizontal: 28, gap: 20 },
  label: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  question: { fontFamily: SCI_FONTS.body, fontSize: 30, lineHeight: 56 },
  actions: { gap: 12, marginTop: 12 },
})
