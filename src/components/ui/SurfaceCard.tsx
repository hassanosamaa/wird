import React from 'react'
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

interface SurfaceCardProps {
  children: React.ReactNode
  /** Emphasised state — tinted fill and accent border. */
  active?: boolean
  /** Accent used by `active` and `tone`. Defaults to the primary colour. */
  accent?: string
  /** Permanently tinted card (e.g. "last read" callouts). */
  tone?: boolean
  padding?: number
  radius?: number
  /** Drop the shadow — for rows inside an already-elevated container. */
  flat?: boolean
  style?: StyleProp<ViewStyle>
}

/**
 * The standard content surface: one radius, one border and one shadow for
 * every card and list row in the app. Blur-free so it stays cheap in long
 * lists — reach for `GlassCard` only for hero surfaces.
 */
export function SurfaceCard({
  children,
  active = false,
  accent,
  tone = false,
  padding = 14,
  radius,
  flat = false,
  style,
}: SurfaceCardProps) {
  const { colors, radius: r, shadows } = useTokens()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const tint = accent ?? colors.primary
  const highlighted = active || tone

  return (
    <View
      style={[
        {
          borderRadius: radius ?? r.lg,
          borderWidth,
          borderColor: highlighted ? alpha(tint, 0.38) : colors.border,
          backgroundColor: highlighted ? alpha(tint, 0.1) : colors.surface,
          padding,
        },
        flat ? null : shadows.sm,
        style,
      ]}
    >
      {children}
    </View>
  )
}
