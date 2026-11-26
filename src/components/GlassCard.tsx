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
import { glassSurface } from '@/theme/glass'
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
  /**
   * Standing on a picture rather than on the page's own ground.
   *
   * Nova's glass is flat — the blur is off and `glassBackground` is opaque,
   * because over the page's own colour a blur costs frames and shows
   * nothing. Over a photograph it shows the photograph, which is the point,
   * so this turns it back on for the one screen that has one.
   */
  translucent?: boolean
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
  translucent = false,
}: GlassCardProps) {
  const { colors, radius, shadows, isDark } = useTokens()
  const glass = glassSurface(colors, isDark)
  const lowEnd = useLowEndDevice()

  const intensity = blurIntensity ?? (translucent ? glass.intensity : colors.glassBlurIntensity)
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const container: ViewStyle = {
    borderRadius: radius.card,
    overflow: noClip ? undefined : 'hidden',
    borderWidth,
    borderColor: translucent ? glass.border : colors.glassBorder,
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
          {
            backgroundColor: translucent ? glass.background : colors.glassBackground,
          },
        ]}
      />
      {/* Inner top highlight gradient */}
      <LinearGradient
        colors={[translucent ? glass.highlight : colors.glassHighlight, 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[StyleSheet.absoluteFill, { height: 48, pointerEvents: 'none' }]}
      />
      {/* Content */}
      <View style={{ padding }}>{children}</View>
    </View>
  )
}
