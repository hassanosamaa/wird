import React, { useCallback, useEffect, useRef } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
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

  useEffect(() => {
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
  }, [isFocused, scaleAnim, opacityAnim])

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
        {options.tabBarIcon?.({ focused: isFocused, color, size: 22 })}
        <Text
          style={[s.tabLabel, { color, fontWeight: isFocused ? '600' : '400' }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  )
}

export function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, radius, shadows, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const lowEnd = useLowEndDevice()

  const TAB_COUNT = state.routes.length
  const BAR_HEIGHT = 62
  const BOTTOM_PAD = Math.max(insets.bottom, 8)
  const TOTAL_HEIGHT = BAR_HEIGHT + BOTTOM_PAD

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
            left: pillX,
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
            if (!isFocused) {
              navigation.navigate(route.name)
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
    gap: 3,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 10,
    textAlign: 'center',
  },
})
