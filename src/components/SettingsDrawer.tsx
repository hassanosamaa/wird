import React, { useCallback } from 'react'
import {
  Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SegmentedControl, type Segment } from '@/components/ui'
import { useTheme, useTokens } from '@/theme/ThemeProvider'
import { alpha, type ThemeMode } from '@/theme/tokens'

/** How far in from the edge a drag counts as reaching for the panel. */
const EDGE = 24
/** Past this much of the panel's width, letting go opens it. */
const OPEN_AT = 0.4

const THEMES: Segment<ThemeMode>[] = [
  { value: 'light', label: 'فاتح', icon: 'sun' },
  { value: 'sepia', label: 'ورقي', icon: 'book' },
  { value: 'dark', label: 'داكن', icon: 'moon' },
  { value: 'system', label: 'النظام', icon: 'settings' },
]

const LINKS: { label: string; hint: string; icon: IconName; route: string }[] = [
  { label: 'كل الإعدادات', hint: 'القارئ، التذكيرات، القراءة', icon: 'settings', route: '/settings' },
  { label: 'مواقيت الصلاة', hint: 'الصلاة القادمة ومواقيت يومك', icon: 'mosque', route: '/prayer' },
  { label: 'ختمتي', hint: 'وردك اليومي وتقدّمك', icon: 'book', route: '/quran/khatmah' },
  { label: 'التحميلات', hint: 'ما هو محفوظ على الجهاز', icon: 'download', route: '/downloads' },
  { label: 'المفضلة', hint: 'القراء والإذاعات', icon: 'heart', route: '/favorites' },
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
  const { colors, radius, shadows, typography } = useTokens()
  const { mode, setMode } = useTheme()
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
    transform: [{ translateX: (1 - progress.value) * panelWidth }],
  }))

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * 0.5,
  }))

  const go = (route: string) => {
    close()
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
              backgroundColor: colors.surfaceSolid,
              borderEndColor: colors.border,
              ...shadows.lg,
            },
            panelStyle,
          ]}
        >
          <View style={s.head}>
            <View style={[s.grip, { backgroundColor: colors.border }]} />
            <Text
              style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
            >
              الإعدادات
            </Text>
            <PressableScale onPress={close} haptic="Light" scaleTo={0.9}>
              <View
                style={[
                  s.closeBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Icon name="x" size={16} color={colors.textSecondary} />
              </View>
            </PressableScale>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
            {/* The one setting changed often enough to belong here outright. */}
            <Text style={[s.sectionLabel, { color: colors.textSecondary }]}>المظهر</Text>
            <SegmentedControl segments={THEMES} selected={mode} onSelect={setMode} />

            <Text style={[s.sectionLabel, { color: colors.textSecondary, marginTop: 20 }]}>
              انتقل إلى
            </Text>
            {LINKS.map((link) => (
              <PressableScale
                key={link.route}
                onPress={() => go(link.route)}
                haptic="Light"
                scaleTo={0.98}
              >
                <View
                  style={[
                    s.link,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <View
                    style={[
                      s.linkIcon,
                      {
                        borderRadius: radius.sm,
                        backgroundColor: alpha(colors.primary, 0.12),
                      },
                    ]}
                  >
                    <Icon name={link.icon} size={17} color={colors.primary} />
                  </View>
                  <View style={s.fill}>
                    <Text style={[s.linkLabel, { color: colors.textPrimary }]}>
                      {link.label}
                    </Text>
                    <Text style={[s.linkHint, { color: colors.textSecondary }]}>
                      {link.hint}
                    </Text>
                  </View>
                  <View style={s.chevron}>
                    <Icon name="chevron" size={15} color={colors.textSecondary} />
                  </View>
                </View>
              </PressableScale>
            ))}
          </ScrollView>
        </Animated.View>
      </GestureDetector>
    </>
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
    borderEndWidth: borderWidth,
    zIndex: 50,
  },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  grip: { width: 4, height: 22, borderRadius: 2 },
  title: { flex: 1, fontWeight: '800' },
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
  linkLabel: { fontSize: 14, fontWeight: '700' },
  linkHint: { fontSize: 11, marginTop: 2 },
  chevron: { transform: [{ rotate: '90deg' }] },
})
