import React from 'react'
import { type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated'
import { duration } from '@/animations/motion'

/** Delay beyond which stagger stops — keeps long lists from crawling in. */
const MAX_STAGGERED_ITEMS = 8

/**
 * Entrance wrapper for list items and sections. Staggers the first few
 * children, then renders the rest immediately, and no-ops under Reduce Motion.
 */
export function Stagger({
  index = 0,
  children,
  style,
}: {
  index?: number
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const reducedMotion = useReducedMotion()

  if (reducedMotion) {
    return <Animated.View style={style}>{children}</Animated.View>
  }

  const delay = Math.min(index, MAX_STAGGERED_ITEMS) * duration.stagger * 0.6

  return (
    <Animated.View
      style={style}
      entering={FadeInDown.delay(delay).duration(duration.slow).springify().damping(20)}
    >
      {children}
    </Animated.View>
  )
}
