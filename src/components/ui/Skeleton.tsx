import React, { useEffect } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  useReducedMotion,
  interpolate,
} from 'react-native-reanimated'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { SurfaceCard } from './SurfaceCard'

/** A single pulsing placeholder block. */
export function SkeletonBlock({
  width,
  height = 12,
  radius = 6,
  style,
}: {
  width?: number | `${number}%`
  height?: number
  radius?: number
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTokens()
  const progress = useSharedValue(0)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion) return
    progress.value = withRepeat(withTiming(1, { duration: 900 }), -1, true)
  }, [progress, reducedMotion])

  const animated = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.45, 0.9]),
  }))

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: alpha(colors.textSecondary, 0.2) },
        animated,
        style,
      ]}
    />
  )
}

/** Placeholder list shown while rows are loading. */
export function SkeletonList({ count = 6 }: { count?: number }) {
  return (
    <View style={s.list}>
      {Array.from({ length: count }).map((_, i) => (
        <SurfaceCard key={i} style={{ opacity: 1 - i * 0.06 }}>
          <View style={s.row}>
            <SkeletonBlock width={44} height={44} radius={12} />
            <View style={s.lines}>
              <SkeletonBlock width="70%" height={13} />
              <SkeletonBlock width="45%" height={10} style={{ marginTop: 8 }} />
            </View>
          </View>
        </SurfaceCard>
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lines: { flex: 1, alignItems: 'flex-end' },
})
