import React, { createContext, useContext } from 'react'
import { StyleSheet, useWindowDimensions, type TextStyle } from 'react-native'
import Animated, {
  Easing, measure, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated'

/**
 * Motion tied to the page's scroll: blocks rise into place as they come on
 * screen, and a line lights up word by word as it crosses the reading line.
 * Each happens once and is not replayed on scrolling back. With reduced
 * motion on, everything simply shows.
 *
 * Wrap the page's Animated.ScrollView content in <ScrollRevealScope> with
 * its scroll offset; the pieces measure themselves on the UI thread.
 */

/** Weighted, decelerating into place: never a linear fade. */
const EASE = Easing.bezier(0.22, 1, 0.36, 1)
/** How far a block rises as it appears. */
const RISE = 32
const RISE_MS = 700
/** Where on the screen a block counts as arrived: a little above the bottom edge. */
const ENTER_AT = 0.9
/** The reading line words light up at, from the top of the screen. */
const READ_AT = 0.62
/** A word not yet reached, as a share of the ink. */
const MUTED = 0.28

const Scope = createContext<SharedValue<number> | null>(null)

export function ScrollRevealScope({ scrollY, children }: { scrollY: SharedValue<number>; children: React.ReactNode }) {
  return <Scope.Provider value={scrollY}>{children}</Scope.Provider>
}

/**
 * A block that rises a short way and fades in the first time it comes on
 * screen. `order` staggers the ones already showing when the page opens.
 */
export function Reveal({ children, order = 0 }: { children: React.ReactNode; order?: number }) {
  const scrollY = useContext(Scope)
  const reduced = useReducedMotion()
  const { height } = useWindowDimensions()
  const ref = useAnimatedRef<Animated.View>()
  const shown = useSharedValue(reduced || !scrollY ? 1 : 0)
  const laidOut = useSharedValue(0)

  useAnimatedReaction(
    () => (scrollY ? scrollY.value : 0) + laidOut.value,
    () => {
      if (shown.value > 0 || !laidOut.value) return
      const m = measure(ref)
      if (!m || m.pageY > height * ENTER_AT) return
      // Those on screen when the page opens come in one after another; later ones at once.
      const delay = scrollY && scrollY.value < 1 ? Math.min(order * 90, 450) : 0
      shown.value = withDelay(delay, withTiming(1, { duration: RISE_MS, easing: EASE }))
    },
  )

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * RISE }],
  }))

  return (
    <Animated.View ref={ref} style={style} onLayout={() => { laidOut.value = 1 }}>
      {children}
    </Animated.View>
  )
}

/**
 * A line set word by word, each starting faint and coming up to full ink as
 * the line crosses the reading line, in reading order. Words that light
 * stay lit.
 */
export function WordLine({ text, style }: { text: string; style: TextStyle }) {
  const scrollY = useContext(Scope)
  const reduced = useReducedMotion()
  const { height } = useWindowDimensions()
  const words = text.split(/\s+/).filter(Boolean)
  const ref = useAnimatedRef<Animated.View>()
  // How many words are lit, never going back down.
  const lit = useSharedValue(reduced || !scrollY ? words.length : 0)
  const laidOut = useSharedValue(0)

  useAnimatedReaction(
    () => (scrollY ? scrollY.value : 0) + laidOut.value,
    () => {
      if (lit.value >= words.length || !laidOut.value) return
      const m = measure(ref)
      if (!m || !m.height) return
      // How far the line has crossed the reading line, 0 to 1, over its own height and a bit more.
      const crossed = (height * READ_AT - m.pageY) / (m.height + height * 0.12)
      const n = Math.floor(Math.max(0, Math.min(1, crossed)) * words.length + (crossed > 0 ? 1 : 0))
      if (n > lit.value) lit.value = Math.min(words.length, n)
    },
  )

  return (
    <Animated.View ref={ref} style={s.line} onLayout={() => { laidOut.value = 1 }}>
      {words.map((w, i) => (
        <Word key={i} word={w} index={i} lit={lit} style={style} />
      ))}
    </Animated.View>
  )
}

function Word({ word, index, lit, style }: { word: string; index: number; lit: SharedValue<number>; style: TextStyle }) {
  const a = useAnimatedStyle(() => ({
    opacity: withTiming(index < lit.value ? 1 : MUTED, { duration: 450, easing: EASE }),
  }))
  return <Animated.Text style={[style, a]}>{word} </Animated.Text>
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap' },
})
