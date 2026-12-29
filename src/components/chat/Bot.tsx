import React, { useEffect } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { duration, easing } from '@/animations/motion'
import { useTokens } from '@/theme/ThemeProvider'

/** Cut from assets/bot.png, which is the drawing at its full size. */
const FACE = require('../../../assets/bot-face.webp')

export function BotFace({ size }: { size: number }) {
  return <Image source={FACE} style={{ width: size, height: size }} resizeMode="contain" accessible={false} />
}

/** The bot at work on an answer: three dots rising in turn. */
export function Thinking() {
  const { colors, radius, spacing, typography } = useTokens()
  const reduced = useReducedMotion()
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel="بدوّر لك"
      style={[s.bubble, { borderRadius: radius.xl, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: spacing.md, gap: spacing.sm }]}
    >
      <Text style={{ color: colors.textSecondary, fontSize: typography.body }}>بدوّر لك</Text>
      {reduced ? null : <View style={s.dots}>{[0, 1, 2].map((i) => <Dot key={i} at={i} color={colors.textSecondary} />)}</View>}
    </View>
  )
}

function Dot({ at, color }: { at: number; color: string }) {
  const up: SharedValue<number> = useSharedValue(0)
  useEffect(() => {
    const step = { duration: duration.slow, easing: easing.inOut }
    up.value = withDelay(at * duration.fast, withRepeat(withSequence(withTiming(1, step), withTiming(0, step)), -1))
    return () => cancelAnimation(up)
  }, [at, up])
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + up.value * 0.65, transform: [{ translateY: -4 * up.value }] }))
  return <Animated.View style={[s.dot, { backgroundColor: color }, style]} />
}

const s = StyleSheet.create({
  bubble: { minHeight: 40, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
})
