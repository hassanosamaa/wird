import React, { useCallback } from 'react'
import {
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  useReducedMotion,
} from 'react-native-reanimated'
import { Pressable, type AccessibilityRole, type AccessibilityState } from 'react-native'
import * as Haptics from 'expo-haptics'
import { spring } from '@/animations/motion'

interface PressableScaleProps {
  onPress?: (e: GestureResponderEvent) => void
  onLongPress?: (e: GestureResponderEvent) => void
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  /** Scale factor when pressed (defaults to 0.96) */
  scaleTo?: number
  /** Haptic style on press (defaults to Light) */
  haptic?: keyof typeof Haptics.ImpactFeedbackStyle | null
  disabled?: boolean
  activeOpacity?: number
  accessibilityLabel?: string
  /** What a screen reader calls it: a button unless said otherwise. */
  accessibilityRole?: AccessibilityRole
  accessibilityState?: AccessibilityState
}

/**
 * Drop-in Pressable replacement that adds:
 *  - Reanimated scale feedback (UI-thread, 60fps)
 *  - Optional expo-haptics on press
 *  - Respects Reduce Motion accessibility setting
 */
/**
 * Fills a sized wrapper, and is measured by its content when there is none.
 *
 * This was `flex: 1`, which in React Native also means `flexBasis: 0`. Where
 * the wrapper is given a size that is right, but `PressableScale` is usually
 * called without one — and then the wrapper measures itself from its child,
 * the child's basis is zero, and the whole thing collapses to no height. A
 * child with its own padding still drew its background, so what came out was
 * a button-shaped block of colour with its label measured to nothing inside
 * it, which is exactly how the reader's "تم" button looked.
 *
 * `flexBasis: 'auto'` keeps the filling and restores the measuring.
 */
const fill = { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' } as const

export function PressableScale({
  onPress,
  onLongPress,
  children,
  style,
  scaleTo = 0.96,
  haptic = 'Light',
  disabled = false,
  activeOpacity,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: PressableScaleProps) {
  const scale = useSharedValue(1)
  const reducedMotion = useReducedMotion()

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: activeOpacity !== undefined && scale.value < 1 ? activeOpacity : 1,
  }))

  const handlePressIn = useCallback(() => {
    if (reducedMotion) return
    scale.value = withSpring(scaleTo, spring.snappy)
  }, [reducedMotion, scale, scaleTo])

  const handlePressOut = useCallback(() => {
    if (reducedMotion) return
    scale.value = withSpring(1, spring.snappy)
  }, [reducedMotion, scale])

  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      if (haptic) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle[haptic]).catch(() => {})
      }
      onPress?.(e)
    },
    [haptic, onPress],
  )

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        onPress={handlePress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityState}
        accessibilityLabel={accessibilityLabel}
        style={fill}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}
