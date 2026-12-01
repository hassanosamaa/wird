import React from 'react'
import { Dimensions, Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

type PatternVariant = 'star8' | 'arabesque' | 'grid'

interface ScreenProps {
  children: React.ReactNode
  /** The ground picture layer; `false` disables it. (Named for the pattern it replaced.) */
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
 * The page shell every screen sits in: themed gradient ground, the app's
 * ground picture (bgStart.jpg, veiled) and safe-area handling.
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


  return (
    <LinearGradient
      colors={[colors.bgFrom, colors.bgMid, colors.bgTo]}
      locations={[0, 0.45, 1]}
      style={s.fill}
    >
      {backdrop}
      {/* The app's ground picture (the Kaaba door) where the page has none of
          its own — in place of the old geometric pattern. Veiled in the
          page's own colour so text holds on it: lightly in the dark look,
          heavily in the light one, where it is only a faint presence. */}
      {pattern ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={GROUND}
            style={{ position: 'absolute', top: 0, left: 0, width: SCREEN.width, height: SCREEN.height }}
            resizeMode="cover"
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(colors.bgFrom, isDark ? 0.55 : 0.86) }]} />
        </View>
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

/** The ground picture, and the whole screen it is sized to (Android keeps a filled picture's own shape). */
const GROUND = require('../../../assets/bgStart.jpg')
const SCREEN = Dimensions.get('screen')

const s = StyleSheet.create({
  fill: { flex: 1 },
})
