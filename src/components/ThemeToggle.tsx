import React, { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path, Circle, G } from 'react-native-svg'
import * as Haptics from 'expo-haptics'
import { useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

interface ThemeToggleProps {
  size?: number
}

/**
 * Animated sun ↔ moon toggle button.
 *
 * Animation:
 *  - Icon rotates + fades between sun and crescent moon SVGs
 *  - Background shifts from light to dark ring
 *  - Light haptic on each toggle
 */
export function ThemeToggle({ size = 40 }: ThemeToggleProps) {
  const { theme, toggleDark, resolvedMode } = useTheme()
  const isDark = resolvedMode === 'dark'

  const fadeAnim = useRef(new Animated.Value(isDark ? 0 : 1)).current
  const rotateAnim = useRef(new Animated.Value(isDark ? 1 : 0)).current
  const scaleAnim = useRef(new Animated.Value(1)).current
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion) {
      // The icon still swaps; it just doesn't spin to get there.
      rotateAnim.setValue(isDark ? 1 : 0)
      fadeAnim.setValue(isDark ? 0 : 1)
      return
    }

    Animated.parallel([
      Animated.spring(rotateAnim, {
        toValue: isDark ? 1 : 0,
        damping: 15,
        stiffness: 200,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: isDark ? 0 : 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start()
  }, [isDark, fadeAnim, rotateAnim, reducedMotion])

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    // Bounce
    if (reducedMotion) {
      toggleDark()
      return
    }
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 0.88, damping: 8, stiffness: 300, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, damping: 12, stiffness: 200, useNativeDriver: true }),
    ]).start()
    toggleDark()
  }

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  })

  const moonOpacity = fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  const sunOpacity = fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })

  const { colors } = theme
  const iconColor = isDark ? colors.secondary : colors.primary
  const bgColor = alpha(iconColor, 0.12)
  const borderColor = alpha(iconColor, 0.26)

  return (
    <Pressable onPress={handlePress} hitSlop={12}>
      <Animated.View
        style={[
          s.container,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: bgColor,
            borderColor,
            transform: [{ scale: scaleAnim }, { rotate: spin }],
          },
        ]}
      >
        {/* Moon */}
        <Animated.View style={[StyleSheet.absoluteFill, s.iconCenter, { opacity: moonOpacity }]}>
          <CrescentIcon size={size * 0.5} color={iconColor} />
        </Animated.View>
        {/* Sun */}
        <Animated.View style={[StyleSheet.absoluteFill, s.iconCenter, { opacity: sunOpacity }]}>
          <SunIcon size={size * 0.52} color={iconColor} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  )
}

// ── Icon sub-components ───────────────────────────────────────────────────────

function CrescentIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

function SunIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={1.75} strokeLinecap="round" />
      <G stroke={color} strokeWidth={1.75} strokeLinecap="round">
        <Path d="M12 2v2" />
        <Path d="M12 20v2" />
        <Path d="M4.22 4.22l1.42 1.42" />
        <Path d="M18.36 18.36l1.42 1.42" />
        <Path d="M2 12h2" />
        <Path d="M20 12h2" />
        <Path d="M4.22 19.78l1.42-1.42" />
        <Path d="M18.36 5.64l1.42-1.42" />
      </G>
    </Svg>
  )
}

const s = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
