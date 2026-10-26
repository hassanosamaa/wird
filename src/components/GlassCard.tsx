import React from 'react'
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useTokens } from '@/theme/ThemeProvider'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'

interface GlassCardProps {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  /** Override blur intensity (defaults to theme value) */
  blurIntensity?: number
  /** Remove horizontal margin for edge-to-edge cards */
  flush?: boolean
  /** Don't clip inner content (useful for absolute-positioned children) */
  noClip?: boolean
  /** Padding override (defaults to 16) */
  padding?: number
}

/**
 * Glassmorphism card — BlurView + semi-transparent overlay + inner highlight.
 * Degrades gracefully to a solid surface on low-end Android devices.
 *
 * Spec:
 *  - BlurView with theme tint
 *  - rgba overlay for correct glass opacity
 *  - 1px border (hairlineWidth on Android)
 *  - Inner top LinearGradient highlight (white 25% → transparent)
 *  - Theme-matched shadow
 */
export function GlassCard({
  children,
  style,
  blurIntensity,
  flush = false,
  noClip = false,
  padding = 16,
}: GlassCardProps) {
  const { colors, radius, shadows } = useTokens()
  const lowEnd = useLowEndDevice()

  const intensity = blurIntensity ?? colors.glassBlurIntensity
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const container: ViewStyle = {
    borderRadius: radius.card,
    overflow: noClip ? undefined : 'hidden',
    borderWidth,
    borderColor: colors.glassBorder,
    marginHorizontal: flush ? 0 : 16,
    marginTop: 14,
    ...shadows.md,
  }

  if (lowEnd) {
    // Solid fallback — no blur
    return (
      <View style={[container, { backgroundColor: colors.surfaceSolid, padding }, style]}>
        {children}
      </View>
    )
  }

  return (
    <View style={[container, style]}>
      {/* Blur layer */}
      <BlurView
        intensity={intensity}
        tint={colors.glassTint}
        style={StyleSheet.absoluteFill}
      />
      {/* Semi-transparent overlay for glass tint */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.glassBackground },
        ]}
      />
      {/* Inner top highlight gradient */}
      <LinearGradient
        colors={[colors.glassHighlight, 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[StyleSheet.absoluteFill, { height: 48, pointerEvents: 'none' }]}
      />
      {/* Content */}
      <View style={{ padding }}>{children}</View>
    </View>
  )
}
