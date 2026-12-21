import React, { useCallback, useEffect } from 'react'
import { askToPinPrayerWidget } from '@/widget/syncWidget'
import { canBubble, toggleBubble } from '@/tasbihBubble'
import {
  Animated as RNAnimated, Image, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native'
import { create } from 'zustand'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** Asked for from a button somewhere, rather than dragged in from the edge. */
const useDrawerRequest = create<{ n: number }>(() => ({ n: 0 }))

/** Opens the settings panel, as pulling it in from the edge does. */
export function openSettingsDrawer() {
  useDrawerRequest.setState((st) => ({ n: st.n + 1 }))
}

/** How far the panel's gradient runs out over the page. */
const FADE = 70

/** How far in from the edge a drag counts as reaching for the panel. */
const EDGE = 24
/** Past this much of the panel's width, letting go opens it. */
const OPEN_AT = 0.4

const LINKS: { label: string; hint: string; icon: IconName; route: string }[] = [
  { label: 'كل الإعدادات', hint: 'صوت المصحف، القراءة، الحفظ', icon: 'settings', route: '/settings' },
  { label: 'الأذكار والأدعية', hint: 'أذكار اليوم وأدعية كل موضع', icon: 'adhkarMorning', route: '/adhkar-duas' },
  { label: 'محفظتي', hint: 'رصيدك ونقاطك وجوايزك الأسبوعية', icon: 'trophy', route: '/wallet' },
  { label: 'أوسمتي', hint: 'الأوسمة اللي كسبتها', icon: 'medal', route: '/medals' },
  { label: 'فهارس التدبّر', hint: 'المتشابهات · الأدعية · الأنبياء', icon: 'map', route: '/tadabbur' },
  { label: 'التحميلات', hint: 'التلاوات اللي على تليفونك، من غير إنترنت', icon: 'download', route: '/downloads' },
  { label: 'الإذاعات', hint: 'أكثر من ١٧٠ إذاعة قرآنية', icon: 'radio', route: '/radio' },
  { label: 'مواقيت الصلاة', hint: 'الصلاة القادمة ومواقيت يومك', icon: 'mosque', route: '/prayer' },
  { label: 'القبلة', hint: 'بوصلة تشاورلك على اتجاه الكعبة', icon: 'compass', route: '/qibla' },
  { label: 'ختمتي', hint: 'وردك اليومي وتقدّمك', icon: 'book', route: '/quran/khatmah' },
  { label: 'إحصاءاتك', hint: 'كل يوم: عملت إيه وكام في المية', icon: 'school', route: '/stats' },
  { label: 'الإشعارات', hint: 'الأذان والأذكار والقيام', icon: 'bell', route: '/notifications' },
  // Not a page: Android's prompt to put the prayer widget on the home screen.
  { label: 'ويدجت المواقيت', hint: 'ضيفه على شاشة الموبايل بضغطة', icon: 'mosque', route: 'widget:pin' },
  // Not a page either: the beads floating over other apps, on or off (build 25 on).
  ...(canBubble() ? [{ label: 'السبحة العايمة', hint: 'سبحة صغيرة فوق أي تطبيق', icon: 'beads' as IconName, route: 'float:toggle' }] : []),
]

/**
 * A panel that lives off the right edge of every screen.
 *
 * Dragged in from the edge rather than reached through a tab, because the
 * settings are not somewhere anyone goes — they are something wanted for a
 * moment, in the middle of whatever else is open, and a tab spent on them
 * would be a tab not spent on the Quran.
 *
 * Right, because the writing runs that way: the edge a thumb falls on at the
 * start of a line is the edge to pull from.
 */
export function SettingsDrawer() {
  const router = useRouter()
  const { colors, radius, shadows, typography, isDark } = useTokens()
  // The panel's words: white on the dark ground, near-black on the light.
  const ink = (a = 1) => alpha(isDark ? '#FFFFFF' : colors.textPrimary, a)
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()

  const panelWidth = Math.min(320, width * 0.85)

  /** 0 closed, 1 open. Everything on screen is driven from this. */
  const progress = useSharedValue(0)
  /** Set while a drag is in flight, so the backdrop stops taking taps. */
  const [open, setOpen] = React.useState(false)

  const settle = useCallback((next: boolean) => {
    setOpen(next)
  }, [])

  const close = useCallback(() => {
    progress.value = withTiming(0, { duration: 220 })
    setOpen(false)
  }, [progress])

  // A button asked for the panel.
  const requested = useDrawerRequest((st) => st.n)
  useEffect(() => {
    if (requested === 0) return
    progress.value = withTiming(1, { duration: 240 })
    setOpen(true)
  }, [requested, progress])



  /** Pulling in from the right edge while the panel is shut. */
  const pullIn = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      // Only a drag that began within a thumb's reach of the edge.
      if (e.absoluteX - e.translationX < width - EDGE) return
      const moved = Math.min(Math.max(-e.translationX, 0), panelWidth)
      progress.value = moved / panelWidth
    })
    .onEnd((e) => {
      const moved = Math.min(Math.max(-e.translationX, 0), panelWidth)
      // A quick flick counts even when it did not travel far.
      const opened = moved / panelWidth > OPEN_AT || e.velocityX < -600
      progress.value = withTiming(opened ? 1 : 0, { duration: 220 })
      runOnJS(settle)(opened)
    })

  /** Pushing it back out once it is in. */
  const pushOut = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      const moved = Math.min(Math.max(e.translationX, 0), panelWidth)
      progress.value = 1 - moved / panelWidth
    })
    .onEnd((e) => {
      const moved = Math.min(Math.max(e.translationX, 0), panelWidth)
      const closed = moved / panelWidth > OPEN_AT || e.velocityX > 600
      progress.value = withTiming(closed ? 0 : 1, { duration: 220 })
      runOnJS(settle)(!closed)
    })

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * (panelWidth + FADE) }],
  }))

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * 0.5,
  }))

  const go = (route: string) => {
    close()
    if (route === 'widget:pin') {
      void askToPinPrayerWidget()
      return
    }
    if (route === 'float:toggle') {
      toggleBubble()
      return
    }
    router.push(route as never)
  }

  return (
    <>
      {/*
        The strip that starts the drag.
       *
       * It sits above everything and is only as wide as a thumb's edge, so a
       * page underneath keeps the rest of its width. It is taken out of the
       * way while the panel is open, where the panel's own gesture takes over.
       */}
      {!open ? (
        <GestureDetector gesture={pullIn}>
          {/*
            No pointerEvents of its own.
           *
           * Marked box-only it would become a touch target and eat every tap
           * along the right edge — which, with the writing running right to
           * left, is exactly where a list row begins. Left to the gesture, a
           * touch passes through until a finger has travelled far enough
           * sideways to be a drag.
           */}
          <View style={[s.edge, { width: EDGE, top: insets.top }]} collapsable={false} />
        </GestureDetector>
      ) : null}

      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[s.backdrop, backdropStyle]}
      >
        <PressableScale onPress={close} scaleTo={1} style={s.fill}>
          <View style={s.fill} />
        </PressableScale>
      </Animated.View>

      <GestureDetector gesture={pushOut}>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[
            s.panel,
            {
              width: panelWidth,
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 16,
            },
            panelStyle,
          ]}
        >
          {/* No edge between the panel and the page: the panel is a dark
              ground that thins out past its open side into a gradient, so
              the two run into each other instead of meeting at a line. */}
          <LinearGradient
            pointerEvents="none"
            colors={[alpha(colors.bgFrom, 0.86), alpha(colors.bgFrom, 0.97)]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[alpha(colors.bgFrom, 0), alpha(colors.bgFrom, 0.5), alpha(colors.bgFrom, 0.86)]}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[s.fadeOut, { width: FADE }]}
          />
          <View style={s.head}>
            <View style={[s.grip, { backgroundColor: colors.primary }]} />
            <View style={s.fill}>
              <Text style={[s.title, { color: ink() }]}>الإعدادات</Text>
              <Text style={[s.subtitle, { color: ink(0.6) }]}>
                لفّ واختر وجهتك
              </Text>
            </View>
            <PressableScale onPress={close} haptic="Light" scaleTo={0.9}>
              <View
                style={[
                  s.closeBtn,
                  { backgroundColor: ink(0.08), borderColor: ink(0.14) },
                ]}
              >
                <Icon name="x" size={16} color={colors.textSecondary} />
              </View>
            </PressableScale>
          </View>

          <LinkWheel onOpen={go} />
        </Animated.View>
      </GestureDetector>
    </>
  )
}


/** One stop on the wheel. */
const ITEM_H = 66
/** The wheel's curve: a circle this wide, whose nearest point is the middle row. */
const ARC_R = 520
/** Where the curve's nearest point sits, in from the panel's far edge. */
const ARC_X = 26

/** How far a row a given distance from the middle falls back along the curve. */
function recess(dy: number) {
  const d = Math.min(Math.abs(dy), ARC_R)
  return ARC_R - Math.sqrt(ARC_R * ARC_R - d * d)
}

/**
 * The links as a wheel turning past a curve.
 *
 * The rows sit along a thin arc at the panel's far edge and scroll through it
 * a stop at a time. The one at the middle is the one chosen: its mark is lit
 * gold, its name is bold and its hint shows; the rest step back along the
 * curve, smaller and fainter the further they are from it. Tapping a row
 * turns it to the middle; tapping the middle one opens it.
 */
function LinkWheel({ onOpen }: { onOpen: (route: string) => void }) {
  const { colors, shadows, isDark } = useTokens()
  const ink = (a = 1) => alpha(isDark ? '#FFFFFF' : colors.textPrimary, a)
  const [viewH, setViewH] = React.useState(0)
  // It opens turned to the middle of the list, not to its first row.
  const MIDDLE = Math.floor(LINKS.length / 2)
  const [centre, setCentre] = React.useState(MIDDLE)
  const scrollY = React.useRef(new RNAnimated.Value(MIDDLE * ITEM_H)).current
  const listRef = React.useRef<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>(null)

  const pad = Math.max(0, (viewH - ITEM_H) / 2)

  const turnTo = (i: number) => listRef.current?.scrollTo({ y: i * ITEM_H, animated: true })

  return (
    <View style={s.fill}>
      <View style={s.fill} onLayout={(e) => setViewH(e.nativeEvent.layout.height)}>
        {viewH > 0 ? (
          <>
            {/* The curve, and the mark on it where the chosen row sits. */}
            <View
              pointerEvents="none"
              style={[
                s.arc,
                {
                  width: ARC_R * 2,
                  height: ARC_R * 2,
                  borderRadius: ARC_R,
                  left: ARC_X - ARC_R * 2,
                  top: viewH / 2 - ARC_R,
                  borderColor: alpha(colors.primary, 0.5),
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[s.arcMark, { left: ARC_X - 7, top: viewH / 2 - 4, backgroundColor: colors.primary }]}
            />

            <RNAnimated.ScrollView
              ref={listRef as never}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_H}
              contentOffset={{ x: 0, y: MIDDLE * ITEM_H }}
              onLayout={() => listRef.current?.scrollTo({ y: MIDDLE * ITEM_H, animated: false })}
              decelerationRate="fast"
              contentContainerStyle={{ paddingVertical: pad }}
              scrollEventThrottle={16}
              onScroll={RNAnimated.event(
                [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                {
                  useNativeDriver: true,
                  listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
                    const i = Math.max(0, Math.min(LINKS.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)))
                    setCentre((c) => (c === i ? c : i))
                  },
                },
              )}
            >
              {LINKS.map((link, i) => {
                // Distances from the middle, a stop at a time, and what each does.
                const stops = [-3, -2, -1, 0, 1, 2, 3]
                const input = stops.map((k) => (i + k) * ITEM_H)
                const shift = scrollY.interpolate({
                  inputRange: input,
                  // Back toward the screen's edge, where the curve is.
                  outputRange: stops.map((k) => recess(k * ITEM_H)),
                  extrapolate: 'clamp',
                })
                const fade = scrollY.interpolate({
                  inputRange: input,
                  outputRange: stops.map((k) => [0.15, 0.35, 0.65, 1, 0.65, 0.35, 0.15][k + 3]),
                  extrapolate: 'clamp',
                })
                const size = scrollY.interpolate({
                  inputRange: input,
                  outputRange: stops.map((k) => [0.82, 0.88, 0.94, 1, 0.94, 0.88, 0.82][k + 3]),
                  extrapolate: 'clamp',
                })
                const on = i === centre

                return (
                  <PressableScale
                    key={link.route}
                    onPress={() => (on ? onOpen(link.route) : turnTo(i))}
                    haptic="Light"
                    scaleTo={0.97}
                  >
                    <RNAnimated.View
                      style={[
                        s.stop,
                        { paddingLeft: ARC_X + 16, opacity: fade, transform: [{ translateX: shift }, { scale: size }] },
                      ]}
                    >
                      {/* Its mark, by the curve; its name, out from it. */}
                      <View
                        style={[
                          s.stopIcon,
                          on
                            ? { backgroundColor: ink(0.08), borderWidth: 1, borderColor: alpha(colors.primary, 0.55) }
                            : { backgroundColor: ink(0.06) },
                        ]}
                      >
                        <Icon
                          name={link.icon}
                          size={on ? 24 : 18}
                          // Gold where it is chosen, as the tab bar marks its tab.
                          color={on ? colors.primary : ink(0.7)}
                        />
                      </View>
                      <View style={s.stopText}>
                        <Text
                          style={[
                            s.stopLabel,
                            { color: on ? ink() : ink(0.7), fontWeight: on ? '800' : '600' },
                          ]}
                          adjustsFontSizeToFit
                          minimumFontScale={0.7}
                        >
                          {link.label}
                        </Text>
                        {on ? (
                          <Text style={[s.stopHint, { color: ink(0.6) }]} adjustsFontSizeToFit minimumFontScale={0.7}>
                            {link.hint}
                          </Text>
                        ) : null}
                      </View>
                    </RNAnimated.View>
                  </PressableScale>
                )
              })}
            </RNAnimated.ScrollView>
          </>
        ) : null}
      </View>

    </View>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  fill: { flex: 1 },

  /*
   * `start` and `end` rather than `right` and `left`, throughout.
   *
   * The app forces RTL, and React Native then quietly swaps every `left` for a
   * `right` — `doLeftAndRightSwapInRTL` is on unless it is turned off. So
   * `right: 0` was putting this panel against the *left* edge of the screen,
   * while the gesture below went on measuring from the right, where a thumb
   * actually is. The two disagreed: you pulled from the right and the panel
   * came in from the left.
   *
   * `start` and `end` are the direction-aware pair and are not touched by that
   * swap, so in a right-to-left layout `start` is the right edge and says so.
   */
  edge: {
    position: 'absolute',
    start: 0,
    bottom: 0,
    zIndex: 40,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
    zIndex: 45,
  },
  panel: {
    position: 'absolute',
    top: 0,
    start: 0,
    bottom: 0,
    paddingHorizontal: 16,
    // The edge facing the page it slides over, which is the far side from the
    // one it is pinned to.

    zIndex: 50,
  },
  // Hangs off the panel's open side, over the page.
  fadeOut: { position: 'absolute', top: 0, bottom: 0, end: -FADE },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  grip: { width: 4, height: 22, borderRadius: 2 },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'left' },
  subtitle: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
  },

  body: { paddingBottom: 24 },
  sectionLabel: { fontSize: 11, fontWeight: '700', marginBottom: 10 },

  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderWidth,
    marginBottom: 8,
  },
  linkIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  linkLabel: { fontSize: 14, fontWeight: '700', textAlign: 'left' },
  linkHint: { fontSize: 11, marginTop: 2, textAlign: 'left' },
  chevron: { transform: [{ rotate: '90deg' }] },

  arc: { position: 'absolute', borderWidth: 1 },
  arcMark: { position: 'absolute', width: 14, height: 8, borderRadius: 4 },
  stop: {
    height: ITEM_H,
    flexDirection: 'row',
    alignItems: 'center',
    // In the forced right-to-left layout 'flex-start' is the right, by the
    // curve; and 'left' (here, 'right'), for the curve's offsets, is swapped
    // to the right as well, so the whole wheel hugs the screen's edge.
    justifyContent: 'flex-start',
    gap: 12,
  },
  // Takes the rest of the row, so a long name has its full width to fit in.
  stopText: { flex: 1, alignItems: 'flex-start' },
  stopLabel: { fontSize: 15, textAlign: 'left' },
  stopHint: { fontSize: 11, marginTop: 2, textAlign: 'left' },
  stopIcon: { width: 46, height: 46, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cta: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  ctaText: { fontSize: 16, fontWeight: '800' },

})
