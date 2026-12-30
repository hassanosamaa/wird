import React, { useCallback, useEffect } from 'react'
import { canHomeWidgets } from '@/widget/homeWidgets'
import { askToPinPrayerWidget } from '@/widget/syncWidget'
import { canBubble, toggleBubble } from '@/tasbihBubble'
import {
  Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View,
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

interface DrawerLink {
  label: string
  icon: IconName
  route: string
  /** Only where the name alone does not say what a tap will do. */
  hint?: string
}

/** Every link, under the few things they are about. */
const GROUPS: { title: string; links: DrawerLink[] }[] = [
  {
    title: 'محتاج حاجة؟',
    links: [{ label: 'اسأل رفيقك', hint: 'احكي أو اسأل، من غير نت', icon: 'bulb', route: '/chat' }],
  },
  {
    title: 'التطبيق',
    links: [
      { label: 'كل الإعدادات', icon: 'settings', route: '/settings' },
      { label: 'الإشعارات', icon: 'bell', route: '/notifications' },
    ],
  },
  {
    title: 'الصلاة والذكر',
    links: [
      { label: 'مواقيت الصلاة', icon: 'mosque', route: '/prayer' },
      { label: 'القبلة', icon: 'compass', route: '/qibla' },
      { label: 'الأذكار والأدعية', icon: 'adhkarMorning', route: '/adhkar-duas' },
    ],
  },
  {
    title: 'القرآن',
    links: [
      { label: 'ختمتي', icon: 'book', route: '/quran/khatmah' },
      { label: 'فهارس التدبّر', icon: 'map', route: '/tadabbur' },
      { label: 'الإذاعات', icon: 'radio', route: '/radio' },
    ],
  },
  {
    title: 'تقدّمك',
    links: [
      { label: 'إحصاءاتك', icon: 'school', route: '/stats' },
      { label: 'أوسمتي', icon: 'medal', route: '/medals' },
      { label: 'محفظتي', icon: 'trophy', route: '/wallet' },
    ],
  },
  {
    title: 'على شاشة الموبايل',
    links: [
      // Not a page: Android's prompt to put the prayer widget on the home screen.
      // From build 33 there is more than one, and a page to choose from.
      canHomeWidgets()
        ? { label: 'الويدجات', hint: 'ساعة ومواقيت وسبحة وأذكار على شاشتك', icon: 'mosque', route: '/widgets' }
        : { label: 'ويدجت المواقيت', hint: 'ضيفه على شاشة الموبايل بضغطة', icon: 'mosque', route: 'widget:pin' },
      // Not a page either: the beads floating over other apps, on or off (build 25 on).
      ...(canBubble() ? [{ label: 'السبحة العايمة', hint: 'سبحة صغيرة فوق أي تطبيق', icon: 'beads' as IconName, route: 'float:toggle' }] : []),
    ],
  },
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
  const { colors, isDark } = useTokens()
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
            </View>
            <PressableScale onPress={close} haptic="Light" scaleTo={0.9} accessibilityLabel="إغلاق">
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

          <LinkGroups onOpen={go} />
        </Animated.View>
      </GestureDetector>
    </>
  )
}


/** The links in their groups: a quiet name over each, and one plain line to a link. */
function LinkGroups({ onOpen }: { onOpen: (route: string) => void }) {
  const { colors, spacing, typography } = useTokens()
  return (
    <ScrollView style={s.fill} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.md }}>
      {GROUPS.map((group) => (
        <View key={group.title}>
          <Text style={[s.groupTitle, { color: colors.textSecondary, fontSize: typography.caption, marginBottom: spacing.xs }]}>
            {group.title}
          </Text>
          {group.links.map((link) => (
            <PressableScale
              key={link.route}
              onPress={() => onOpen(link.route)}
              haptic="Light"
              scaleTo={0.97}
              accessibilityLabel={link.hint ? `${link.label}، ${link.hint}` : link.label}
            >
              <View style={[s.link, { gap: spacing.md, paddingVertical: spacing.xs }]}>
                <Icon name={link.icon} size={20} color={colors.textSecondary} />
                <View style={s.fill}>
                  <Text style={[s.linkLabel, { color: colors.textPrimary, fontSize: typography.body }]}>{link.label}</Text>
                  {link.hint ? (
                    <Text style={[s.linkHint, { color: colors.textSecondary, fontSize: typography.caption }]}>{link.hint}</Text>
                  ) : null}
                </View>
              </View>
            </PressableScale>
          ))}
        </View>
      ))}
    </ScrollView>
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
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
  },

  groupTitle: { fontWeight: '600', textAlign: 'left' },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  linkLabel: { fontWeight: '600', textAlign: 'left' },
  linkHint: { textAlign: 'left' },
})
