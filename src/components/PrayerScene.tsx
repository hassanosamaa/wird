import React, { useEffect, useRef, useState } from 'react'
import {
  Animated, AppState, StyleSheet, useWindowDimensions, View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { sceneAt, type PrayerScene as Scene } from '@/prayers'
import type { PrayerTimings } from '@/api'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/**
 * The five hours of the day, each with the light that belongs to it.
 *
 * `night` is not about the picture being dark — it is about which way the
 * veil over it has to lean for the words on top to stay readable. A bright
 * noon sky needs the page's own ground laid over it more heavily than a
 * midnight one does.
 */
const SCENES: Record<Scene, { source: number; night: boolean }> = {
  // One picture for each of the six, from assets/scenes.
  fajr: { source: require('../../assets/scenes/sceneFajr.jpg'), night: true },
  sunrise: { source: require('../../assets/scenes/sceneShrok.jpg'), night: false },
  dhuhr: { source: require('../../assets/scenes/sceneDohr.jpg'), night: false },
  asr: { source: require('../../assets/scenes/sceneAsr.jpg'), night: false },
  maghrib: { source: require('../../assets/scenes/sceneMagrb.jpg'), night: true },
  isha: { source: require('../../assets/scenes/sceneIshaa.jpg'), night: true },
}

/**
 * The hour of the day, behind everything.
 *
 * A photograph of the hour the reader is actually in — dawn at dawn, the
 * sun high at noon, the lamps lit at Isha — turned over by the adhan rather
 * than by the clock. It is the one thing on the screen that says what time
 * it is without a number.
 *
 * Over it goes a veil in the page's own ground colour. That veil is the
 * whole reason the screen stays readable in all three themes over five
 * photographs of very different brightness: whatever is underneath, what the
 * text sits on is the theme's own background at a known strength. It is
 * heaviest at the top, where the greeting sits on the picture with no card
 * under it, and lifts through the middle where the picture is worth seeing.
 */
export function PrayerSceneBackground({
  timings,
}: {
  timings?: PrayerTimings
}) {
  const { colors, isDark } = useTokens()
  const { width, height } = useWindowDimensions()

  const [scene, setScene] = useState<Scene>(() => sceneAt(timings))

  /*
   * The hour turns five times a day, so there is nothing to gain by watching
   * the clock closely — a minute's lateness in changing a photograph is not
   * noticeable. Coming back to the app is checked as well, since that is how
   * most of the crossings will actually be met.
   */
  useEffect(() => {
    const settle = () => setScene(sceneAt(timings))
    settle()
    const timer = setInterval(settle, 60_000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') settle()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [timings])

  /** The picture fades in rather than cutting, including across the hour. */
  const fade = useRef(new Animated.Value(0)).current
  useEffect(() => {
    fade.setValue(0)
    Animated.timing(fade, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    }).start()
  }, [scene, fade])

  const { source, night } = SCENES[scene]

  /*
   * The veil, and how little of it there can be.
   *
   * Light enough that the photograph is a photograph and not a rumour of
   * one, heavy enough that what sits on it keeps its contrast — the cards
   * carry most of that load themselves, so this only has to be thick where
   * bare words sit on the picture, which is the top. A bright noon sky takes
   * a little more than a midnight one.
   */
  // Light mode keeps the veil thin: a white wash over a photograph turns it
  // to milk, and the cards are frosted glass that carry their own contrast.
  // Only the very top, under the date, keeps enough to hold dark text.
  const veil = isDark
    ? (night ? [0.58, 0.18, 0.16, 0.46] : [0.64, 0.24, 0.22, 0.48])
    : (night ? [0.42, 0.08, 0.04, 0.16] : [0.48, 0.1, 0.05, 0.18])

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/*
        Measured rather than stretched.
       *
       * `absoluteFill` pins all four edges, which constrains any ordinary
       * view — but an image carries its own width and height, and given the
       * choice it kept them: the picture came out at its own proportions,
       * the height of the screen and nowhere near its width, banked against
       * the start edge with the page's bare ground beside it. Given the two
       * numbers outright there is nothing left for it to decide.
       */}
      <Animated.Image
        source={source}
        resizeMode="cover"
        style={[s.scene, { width, height, opacity: fade }]}
      />
      <LinearGradient
        colors={[
          alpha(colors.bgMid, veil[0]),
          alpha(colors.bgMid, veil[1]),
          alpha(colors.bgMid, veil[2]),
          alpha(colors.bgMid, veil[3]),
        ]}
        locations={[0, 0.26, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

const s = StyleSheet.create({
  scene: { position: 'absolute', top: 0, start: 0 },
})
