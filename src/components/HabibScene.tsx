import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { HABIB_CARD_ART, HABIB_SKY_ART } from '@/libraryArt'
import { darkTheme } from '@/theme/tokens'

/** The sky's picture is the top of the land's: this much of its height. */
const SKY_SHARE = 160 / 384
/** One way of the camera's move in, and of the clouds' drift. Unequal, so the two never repeat together. */
const CAMERA_MS = 11_000
const CLOUDS_MS = 17_000

/** Dust on the wind: where it starts (shares of the picture), its size, how long it takes to cross, and when it sets off. */
const DUST = [
  { x: 0.08, y: 0.72, size: 2, ms: 6200, wait: 0 },
  { x: 0.3, y: 0.86, size: 3, ms: 7600, wait: 1400 },
  { x: 0.02, y: 0.5, size: 2, ms: 8400, wait: 2600 },
  { x: 0.42, y: 0.64, size: 2, ms: 6800, wait: 3600 },
  { x: 0.2, y: 0.94, size: 3, ms: 7200, wait: 4700 },
]

/** There and back without end, easing at both ends. */
const sway = (v: Animated.Value, ms: number) => Animated.loop(Animated.sequence(
  [1, 0].map((toValue) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true })),
))

/**
 * The picture on the «الحبيب… كأنك تراه» card, moving like a slow film: the
 * camera draws in on Makkah while the clouds pass behind its hills and dust
 * blows over the road. Two still layers (scripts/build-habib-art.cjs) and the
 * native driver, so there is no video to load. Still while its page is not the
 * one in front, and for a reader whose phone asks for less motion.
 */
export function HabibScene({ width, height }: { width: number; height: number }) {
  const camera = useRef(new Animated.Value(0)).current
  const clouds = useRef(new Animated.Value(0)).current
  const dust = useRef(DUST.map(() => new Animated.Value(0))).current

  // Still until the phone has answered.
  const [still, setStill] = useState(true)
  useEffect(() => {
    let live = true
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setStill(on) }, () => { if (live) setStill(false) })
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill)
    return () => { live = false; sub.remove() }
  }, [])

  useFocusEffect(useCallback(() => {
    if (still) return
    const moves = [
      sway(camera, CAMERA_MS),
      sway(clouds, CLOUDS_MS),
      ...DUST.map((d, i) => Animated.loop(Animated.sequence([
        Animated.delay(d.wait),
        Animated.timing(dust[i], { toValue: 1, duration: d.ms, easing: Easing.linear, useNativeDriver: true }),
      ]))),
    ]
    moves.forEach((m) => m.start())
    return () => moves.forEach((m) => m.stop())
  }, [still, camera, clouds, dust]))

  // Always a little larger than the box, so no edge comes into view.
  const zoom = camera.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.16] })
  const rise = camera.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.02] })
  const drift = clouds.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.08, width * 0.08] })

  return (
    <View style={[s.box, { width, height }]} pointerEvents="none">
      {/* Pixel sizes: on Android a filled image keeps its own shape. */}
      <Animated.Image
        source={HABIB_SKY_ART}
        style={[s.layer, { width, height: Math.round(height * SKY_SHARE), transform: [{ translateX: drift }, { scale: 1.2 }] }]}
        resizeMode="stretch"
      />
      <Animated.Image
        source={HABIB_CARD_ART}
        style={[s.layer, { width, height, transform: [{ translateY: rise }, { scale: zoom }] }]}
        resizeMode="stretch"
      />
      {DUST.map((d, i) => (
        <Animated.View
          key={i}
          style={[s.layer, {
            top: d.y * height,
            end: d.x * width,
            width: d.size,
            height: d.size,
            borderRadius: d.size,
            backgroundColor: darkTheme.colors.primary,
            opacity: dust[i].interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [0, 0.75, 0.5, 0] }),
            transform: [
              { translateX: dust[i].interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.3] }) },
              { translateY: dust[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -height * 0.1, -height * 0.14] }) },
            ],
          }]}
        />
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  box: { position: 'absolute', top: 0, end: 0, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, end: 0 },
})
