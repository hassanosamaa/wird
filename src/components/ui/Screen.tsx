import React from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GeometricBackground } from '@/components/GeometricBackground'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

type PatternVariant = 'star8' | 'arabesque' | 'grid'

interface ScreenProps {
  children: React.ReactNode
  /** Geometric pattern layer; `false` disables it. */
  pattern?: PatternVariant | false
  /** Pad the top by the safe-area inset (default: true). */
  safeTop?: boolean
  /** Extra padding added on top of the safe-area inset. */
  topOffset?: number
  /**
   * Something to lay over the ground and under everything else — a
   * photograph of the hour, on the home screen. It fills the whole shell,
   * safe areas included, because a picture that stops at the status bar
   * reads as a mistake.
   */
  backdrop?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The page shell every screen sits in: themed gradient ground, a faint
 * geometric pattern and safe-area handling.
 *
 * Replaces the hardcoded `['#EAF4F2','#F2EDE5','#F5EDEA']` gradients that
 * previously locked every screen to the light palette.
 */
export function Screen({
  children,
  pattern = 'star8',
  safeTop = true,
  topOffset = 0,
  backdrop,
  style,
}: ScreenProps) {
  const { colors, isDark } = useTokens()
  const insets = useSafeAreaInsets()

  // Keep the pattern at 3–5% so it reads as texture, never as content.
  const patternColor = alpha(
    isDark ? colors.primary : colors.secondary,
    isDark ? 0.07 : 0.055,
  )

  return (
    <LinearGradient
      colors={[colors.bgFrom, colors.bgMid, colors.bgTo]}
      locations={[0, 0.45, 1]}
      style={s.fill}
    >
      {backdrop}
      {pattern ? (
        <GeometricBackground color={patternColor} variant={pattern} tileSize={76} />
      ) : null}
      <View
        style={[
          s.fill,
          { paddingTop: (safeTop ? insets.top : 0) + topOffset },
          style,
        ]}
      >
        {children}
      </View>
    </LinearGradient>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
})
