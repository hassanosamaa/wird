import React, { useCallback, useEffect, useRef } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from 'expo-router/tabs'
import { useTokens } from '@/theme/ThemeProvider'
import { useTabBar } from '@/store/tabBar'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { useReducedMotion } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'

interface TabItemProps {
  route: BottomTabBarProps['state']['routes'][number]
  index: number
  isFocused: boolean
  options: BottomTabBarProps['descriptors'][string]['options']
  colors: ReturnType<typeof useTokens>['colors']
  onPress: () => void
  onLayout: (e: LayoutChangeEvent) => void
}

function TabItem({ route, isFocused, options, colors, onPress, onLayout }: TabItemProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current
  const opacityAnim = useRef(new Animated.Value(isFocused ? 1 : 0.65)).current
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion) {
      // Same end state, no travel.
      scaleAnim.setValue(isFocused ? 1.1 : 1)
      opacityAnim.setValue(isFocused ? 1 : 0.65)
      return
    }

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: isFocused ? 1.1 : 1,
        damping: 15,
        stiffness: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: isFocused ? 1 : 0.65,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start()
  }, [isFocused, scaleAnim, opacityAnim, reducedMotion])

  const label =
    typeof options.tabBarLabel === 'string'
      ? options.tabBarLabel
      : options.title ?? route.name
  const color = isFocused ? colors.iconActive : colors.iconInactive

  return (
    <Pressable
      key={route.key}
      onPress={onPress}
      onLayout={onLayout}
      style={s.tab}
      accessibilityRole="button"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
    >
      <Animated.View
        style={[s.tabInner, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}
      >
        {/*
          The icon alone.
         *
         * The label is kept on the accessibility node above rather than drawn:
         * a screen reader still announces which tab this is, while the bar
         * itself stays a row of marks. Five Arabic words across a phone had to
         * be set small enough that they were decoration more than reading.
         */}
        {options.tabBarIcon?.({ focused: isFocused, color, size: 24 })}
      </Animated.View>
    </Pressable>
  )
}

/**
 * SDK 58 changed what a custom tab bar is handed. There is no `navigation`
 * any more: the bar is given `navigateToTab(routeKey)` to move with, and an
 * `emitter` to announce the press on. Going through both is what keeps a
 * screen's own `tabPress` listener working — the one that scrolls a list
 * back to the top when its tab is tapped again, and that can call
 * `preventDefault()` to stop the move.
 */
export function GlassTabBar({
  state, descriptors, emitter, navigateToTab,
}: BottomTabBarProps) {
  const { colors, radius, shadows, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const lowEnd = useLowEndDevice()

  const TAB_COUNT = state.routes.length
  const BAR_HEIGHT = 62
  const BOTTOM_PAD = Math.max(insets.bottom, 8)
  const TOTAL_HEIGHT = BAR_HEIGHT + BOTTOM_PAD

  /**
   * Tells whatever stacks on top how tall this is.
   *
   * Reset to zero on the way out, so a screen with no tab bar does not
   * leave the player floating where the bar used to be.
   */
  const reportHeight = useTabBar((st) => st.setHeight)
  useEffect(() => {
    reportHeight(TOTAL_HEIGHT)
    return () => reportHeight(0)
  }, [TOTAL_HEIGHT, reportHeight])

  const tabWidths = useRef<number[]>(new Array(TAB_COUNT).fill(0))
  const tabOffsets = useRef<number[]>(new Array(TAB_COUNT).fill(0))

  const pillX = useRef(new Animated.Value(0)).current
  const pillW = useRef(new Animated.Value(0)).current

  const movePill = useCallback(
    (index: number) => {
      Animated.parallel([
        Animated.spring(pillX, {
          toValue: tabOffsets.current[index] + tabWidths.current[index] * 0.1,
          damping: 18,
          stiffness: 200,
          mass: 0.9,
          useNativeDriver: false,
        }),
        Animated.spring(pillW, {
          toValue: tabWidths.current[index] * 0.8,
          damping: 18,
          stiffness: 200,
          mass: 0.9,
          useNativeDriver: false,
        }),
      ]).start()
    },
    [pillW, pillX],
  )

  useEffect(() => {
    const t = setTimeout(() => movePill(state.index), 50)
    return () => clearTimeout(t)
  }, [state.index, movePill])

  const handleLayout = useCallback(
    (index: number) => (e: LayoutChangeEvent) => {
      const { width, x } = e.nativeEvent.layout
      tabWidths.current[index] = width
      tabOffsets.current[index] = x
      if (index === state.index) movePill(state.index)
    },
    [state.index, movePill],
  )

  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <View
      style={[
        s.wrapper,
        {
          height: TOTAL_HEIGHT,
          paddingBottom: BOTTOM_PAD,
          borderTopWidth: borderWidth,
          borderTopColor: colors.tabBarBorder,
          ...shadows.md,
        },
      ]}
    >
      {!lowEnd ? (
        <BlurView
          intensity={colors.glassBlurIntensity}
          tint={colors.glassTint}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: lowEnd ? colors.surfaceSolid : colors.tabBarBg },
        ]}
      />

      {/* Sliding pill — pointerEvents in style, not as a prop */}
      <Animated.View
        style={[
          s.pill,
          {
            backgroundColor: alpha(colors.tabBarPill, 0.10),
            borderColor: alpha(colors.tabBarPill, 0.25),
            /*
             * `end`, not `left`.
             *
             * The offsets this is driven by come from `onLayout`, which
             * measures from the row's own leading edge — the right one, the
             * app being right-to-left. `left` does not mean that: with RTL
             * forced, React Native quietly reads a `left` as a `right`, so
             * the pill was placed the same distance from the wrong side and
             * landed on the tab opposite the one tapped. Choosing the home
             * tab lit the last one.
             *
             * `end` is the direction-aware edge and is not touched by that
             * swap, so it lines up with what was measured.
             */
            end: pillX,
            width: pillW,
            borderRadius: radius.full,
            pointerEvents: 'none',
          },
        ]}
      />

      <View style={s.row}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key]
          const isFocused = state.index === index

          const onPress = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})

            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            })

            // Named by key rather than by name: the key is what is unique, and
            // it is what navigateToTab expects.
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key)
            }
          }

          return (
            <TabItem
              key={route.key}
              route={route}
              index={index}
              isFocused={isFocused}
              options={options}
              colors={colors}
              onPress={onPress}
              onLayout={handleLayout(index)}
            />
          )
        })}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  wrapper: {
    position: 'relative',
    overflow: 'hidden',
  },
  pill: {
    position: 'absolute',
    top: 6,
    height: 50,
    borderWidth: 1,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
