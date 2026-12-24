import React, { createContext, useContext } from 'react'
import { View, useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'

// What a page read by scrolling gives its blocks: the scroll, and each
// section's top, so a block knows how far it has come into view. A block
// measures itself from its section, so it must be the section's direct child.

/* ───────────────────────────── scroll context ───────────────────────────── */

export interface ScrollCtx {
  y: SharedValue<number>
  H: number
  reduced: boolean
  /** «وضع التركيز», eased from 0 to 1 as it is turned on. */
  focus: SharedValue<number>
}
export const ScrollContext = createContext<ScrollCtx | null>(null)
/** The top of the section a block sits in, in points from the page's top. */
export const SectionTop = createContext<SharedValue<number> | null>(null)

/** A section: its blocks measure themselves from its top. */
export function Section({ children, onTop, style }: { children: React.ReactNode; onTop?: (y: number, h: number) => void; style?: object }) {
  const top = useSharedValue(0)
  return (
    <SectionTop.Provider value={top}>
      <View
        style={style}
        onLayout={(e) => {
          top.value = e.nativeEvent.layout.y
          onTop?.(e.nativeEvent.layout.y, e.nativeEvent.layout.height)
        }}
      >
        {children}
      </View>
    </SectionTop.Provider>
  )
}

/**
 * How far a block has come into view, 0 to 1, from the scroll: 0 while it
 * is below the screen, 1 once it has risen a fifth of the way up. And how
 * clear «وضع التركيز» leaves it: whole at the middle of the screen, faded
 * the farther it lies from there.
 */
export function useInView(span = 0.2, at = 0.9) {
  const ctx = useContext(ScrollContext)!
  const top = useContext(SectionTop)!
  const local = useSharedValue(0)
  const tall = useSharedValue(0)
  const onLayout = (e: LayoutChangeEvent) => {
    local.value = e.nativeEvent.layout.y
    tall.value = e.nativeEvent.layout.height
  }
  const p = (v: number) => {
    'worklet'
    if (ctx.reduced) return 1
    return Math.min(Math.max((v + ctx.H * at - (top.value + local.value)) / (ctx.H * span), 0), 1)
  }
  const clear = (v: number) => {
    'worklet'
    const f = ctx.focus.value
    if (f === 0) return 1
    const mid = v + ctx.H * 0.5
    const start = top.value + local.value
    const far = Math.max(0, start - mid, mid - (start + tall.value))
    return 1 - f * 0.8 * Math.min(far / (ctx.H * 0.3), 1)
  }
  /** 1 while the block holds the middle of the screen, falling to 0 as it moves off it. */
  const near = (v: number) => {
    'worklet'
    if (ctx.reduced) return 1
    const mid = v + ctx.H * 0.5
    const start = top.value + local.value
    const far = Math.max(0, start - mid, mid - (start + tall.value))
    return 1 - Math.min(far / (ctx.H * 0.45), 1)
  }
  return { p, clear, near, y: ctx.y, onLayout }
}

/** A block that rises into place — or, for a voice in the dialogue, comes in from its side. */
export function Reveal({ children, from = 'below', style }: { children: React.ReactNode; from?: 'below' | 'start' | 'end'; style?: object }) {
  const { p, clear, y, onLayout } = useInView()
  const a = useAnimatedStyle(() => {
    const v = p(y.value)
    // A short way in: enough to feel the page move, not enough to tire the eye.
    const shift = (1 - v) * (from === 'below' ? 20 : 16)
    return {
      opacity: v * clear(y.value),
      transform: from === 'below' ? [{ translateY: shift }] : [{ translateX: from === 'start' ? shift : -shift }],
    }
  })
  return <Animated.View onLayout={onLayout} style={[style, a]}>{children}</Animated.View>
}

/**
 * The page's side margin: 22 on a phone, and on a wider screen whatever
 * keeps the text to 640 across, so a line never runs too long to follow.
 */
export function useSideInset() {
  const { width } = useWindowDimensions()
  return Math.max(22, (width - 640) / 2)
}
