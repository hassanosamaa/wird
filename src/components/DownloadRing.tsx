import React, { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'

interface Props {
  /** 0–1, or -1 while the server has not said how big the file is. */
  progress: number
  onCancel: () => void
  size?: number
  color?: string
}

/**
 * A download under way: a ring that fills as the file arrives, with a stop
 * square in the middle. Tapping it stops the download and throws away what
 * had come so far.
 *
 * With no size to measure against, a quarter of the ring turns instead, so
 * it still reads as moving.
 */
export function DownloadRing({ progress, onCancel, size = 34, color }: Props) {
  const { colors } = useTokens()
  const tint = color ?? colors.primary
  const stroke = Math.max(2.5, size / 12)
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const known = progress >= 0
  const filled = known ? Math.max(0.03, Math.min(1, progress)) : 0.25

  const spin = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (known) return
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }),
    )
    loop.start()
    return () => { loop.stop(); spin.setValue(0) }
  }, [known, spin])
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })

  const square = Math.round(size * 0.3)

  return (
    <PressableScale onPress={onCancel} haptic="Medium" scaleTo={0.85} accessibilityLabel="إيقاف التحميل">
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[StyleSheet.absoluteFill, !known && { transform: [{ rotate }] }]}>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(tint, 0.2)} strokeWidth={stroke} fill="none" />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={tint}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={circ * (1 - filled)}
              // Start at the top and run clockwise.
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
        </Animated.View>
        <View style={{ width: square, height: square, borderRadius: 2, backgroundColor: tint }} />
      </View>
    </PressableScale>
  )
}
