import React, { useEffect, useRef, useState } from 'react'
import { Animated, Dimensions, Image, StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { HijriMonthArt } from '@/components/HijriMonthArt'
import { reckonedMonth, savedMonth } from '@/hijriMonth'

const BG = require('../../assets/bgStart.jpg')
const EMBLEM = require('../../assets/logo-splash.png')

/** How long the picture holds before it fades, and the fade itself. */
const HOLD_MS = 1400
const FADE_MS = 450

const EMBLEM_H = Math.round(200 * 780 / 536)
/** The hijri month's picture, and its distance under the emblem. */
const MONTH_SIZE = 132
const MONTH_GAP = 24

/** Shown once per launch, not again when a screen remounts. */
let shownThisLaunch = false

/**
 * The opening picture — the door of the Kaaba — over the app as it starts.
 *
 * Android's own splash can only be an icon on a flat colour, so this takes
 * over from it as soon as the picture is drawn — the same emblem, now on the
 * full picture — and stays while the app loads underneath, then holds a
 * moment and fades.
 */
export function StartScreen({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(shownThisLaunch)
  const fade = useRef(new Animated.Value(1)).current

  // Asked of the phone alone: the opening never waits for a connection.
  const [month, setMonth] = useState<number | null>(null)
  useEffect(() => {
    if (shownThisLaunch) return
    let on = true
    savedMonth().then((m) => { if (on) setMonth(m ?? reckonedMonth()) })
    return () => { on = false }
  }, [])

  useEffect(() => {
    if (gone || !ready) return
    shownThisLaunch = true
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true })
        .start(() => setGone(true))
    }, HOLD_MS)
    return () => clearTimeout(t)
  }, [ready, gone, fade])

  if (gone) return null

  const { width, height } = Dimensions.get('screen')
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.wrap, { opacity: fade }]} pointerEvents="none">
      <StatusBar style="light" />
      {/* Sized in numbers: on Android a picture set to fill keeps its own shape. */}
      <Image
        source={BG}
        style={{ position: 'absolute', top: 0, left: 0, width, height }}
        resizeMode="cover"
        // The system splash (an icon on a flat colour) gives way the moment
        // the picture is on screen, rather than waiting for the fonts.
        onLoadEnd={() => { SplashScreen.hideAsync().catch(() => {}) }}
      />
      <View style={s.center}>
        <Image source={EMBLEM} style={s.emblem} resizeMode="contain" />
      </View>
      {/* Under the emblem, which stays where the system splash drew it. */}
      {month ? (
        <View style={[s.month, { top: height / 2 + EMBLEM_H / 2 + MONTH_GAP }]}>
          <HijriMonthArt month={month} size={MONTH_SIZE} />
        </View>
      ) : null}
    </Animated.View>
  )
}

const s = StyleSheet.create({
  wrap: { backgroundColor: '#070708', zIndex: 1000, elevation: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The same size the native splash draws it at, so the switch is seamless.
  // logo-splash is 536×780 (رفيق المسلم); the native splash draws it 200 wide.
  emblem: { width: 200, height: EMBLEM_H },
  month: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
})
