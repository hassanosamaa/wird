import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { HABIB_CARD_ART, HABIB_HERO_ART, HABIB_HERO_SKY_ART, HABIB_SKY_ART } from '@/libraryArt'
import { darkTheme } from '@/theme/tokens'

/**
 * The two pictures it is drawn from, and how far they move. `skyShare`: the
 * sky's picture is the top of the land's, this much of its height. `drift`:
 * the clouds' way to each side, as a share of the width; `skyScale` is what
 * keeps the sky's edges out of view at the ends of it. `foot`: the land grows
 * from its foot, where a cover melts into its page, and not from its middle.
 */
const SHOTS = {
  card: { land: HABIB_CARD_ART, sky: HABIB_SKY_ART, skyShare: 160 / 384, skyScale: 1.2, drift: 0.08, zoom: 1.16, foot: false, dust: 1 },
  cover: { land: HABIB_HERO_ART, sky: HABIB_HERO_SKY_ART, skyShare: 330 / 756, skyScale: 1.14, drift: 0.06, zoom: 1.12, foot: true, dust: 0.75 },
}
/** One way of the camera's move in, and of the clouds' drift. Unequal, so the two never repeat together. */
const CAMERA_MS = 7_500
const CLOUDS_MS = 11_500

/** Dust on the wind: where it starts (shares of the picture), its size, how long it takes to cross, and when it sets off. */
const DUST = [
  { x: 0.08, y: 0.72, size: 2, ms: 4400, wait: 0 },
  { x: 0.3, y: 0.86, size: 3, ms: 5400, wait: 1400 },
  { x: 0.02, y: 0.5, size: 2, ms: 6000, wait: 2600 },
  { x: 0.42, y: 0.64, size: 2, ms: 4800, wait: 3600 },
  { x: 0.2, y: 0.94, size: 3, ms: 5100, wait: 4700 },
]

/** There and back without end, easing at both ends. */
const sway = (v: Animated.Value, ms: number) => Animated.loop(Animated.sequence(
  [1, 0].map((toValue) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true })),
))

/**
 * The picture of «الحبيب… كأنك تراه», on its card and across the top of its
 * page (`shot`), moving like a slow film: the
 * camera draws in on Makkah while the clouds pass behind its hills and dust
 * blows over the road. Two still layers (scripts/build-habib-art.cjs, build-habib-hero.py) and the
 * native driver, so there is no video to load. Still while its page is not the
 * one in front, and for a reader whose phone asks for less motion.
 */
export function HabibScene({ width, height, shot = 'card' }: { width: number; height: number; shot?: keyof typeof SHOTS }) {
  const { land, sky, skyShare, skyScale, drift: sideways, zoom: near, foot, dust: dustDown } = SHOTS[shot]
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
  const zoom = camera.interpolate({ inputRange: [0, 1], outputRange: [1.02, near] })
  const rise = camera.interpolate({ inputRange: [0, 1], outputRange: foot ? [-height * 0.01, (-height * (near - 1)) / 2] : [0, -height * 0.02] })
  const drift = clouds.interpolate({ inputRange: [0, 1], outputRange: [-width * sideways, width * sideways] })

  return (
    <View style={[s.box, { width, height }]} pointerEvents="none">
      {/* Pixel sizes: on Android a filled image keeps its own shape. */}
      <Animated.Image
        source={sky}
        style={[s.layer, { width, height: Math.round(height * skyShare), transform: [{ translateX: drift }, { scale: skyScale }] }]}
        resizeMode="stretch"
      />
      <Animated.Image
        source={land}
        style={[s.layer, { width, height, transform: [{ translateY: rise }, { scale: zoom }] }]}
        resizeMode="stretch"
      />
      {DUST.map((d, i) => (
        <Animated.View
          key={i}
          style={[s.layer, {
            top: d.y * dustDown * height,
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
