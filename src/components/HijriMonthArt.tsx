import React, { memo, useEffect } from 'react'
import { Image } from 'react-native'
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated'
import { duration, easing, spring, timing } from '@/animations/motion'

/** Made by scripts/build-month-art.py. */
const ART = [
  require('../../assets/months/01.webp'),
  require('../../assets/months/02.webp'),
  require('../../assets/months/03.webp'),
  require('../../assets/months/04.webp'),
  require('../../assets/months/05.webp'),
  require('../../assets/months/06.webp'),
  require('../../assets/months/07.webp'),
  require('../../assets/months/08.webp'),
  require('../../assets/months/09.webp'),
  require('../../assets/months/10.webp'),
  require('../../assets/months/11.webp'),
  require('../../assets/months/12.webp'),
]

/** One way of the float: slow enough to be felt rather than watched. */
const FLOAT_MS = duration.verySlow * 4

/**
 * The hijri month's picture: it grows into place, then floats gently.
 * Under reduced motion it is simply there. `still` stops the float while
 * nobody is looking.
 */
export const HijriMonthArt = memo(function HijriMonthArt({
  month, size, delay = 0, still = false,
}: { month: number; size: number; delay?: number; still?: boolean }) {
  const reduced = useReducedMotion()
  const shown = useSharedValue(reduced ? 1 : 0)
  const grown = useSharedValue(reduced ? 1 : 0)
  const float = useSharedValue(0)

  useEffect(() => {
    if (reduced) { shown.value = 1; grown.value = 1; return }
    shown.value = withDelay(delay, withTiming(1, timing.slow))
    grown.value = withDelay(delay, withSpring(1, spring.bouncy))
  }, [reduced, delay, shown, grown])

  useEffect(() => {
    if (reduced || still) { float.value = withTiming(0, timing.slow); return }
    float.value = withRepeat(withTiming(1, { duration: FLOAT_MS, easing: easing.inOut }), -1, true)
    return () => cancelAnimation(float)
  }, [reduced, still, float])

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateY: -float.value * size * 0.05 },
      { rotate: `${(float.value - 0.5) * 2}deg` },
      { scale: 0.6 + grown.value * 0.4 },
    ],
  }))

  const art = ART[month - 1]
  if (!art) return null
  return (
    <Animated.View style={style} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={art} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />
    </Animated.View>
  )
})
