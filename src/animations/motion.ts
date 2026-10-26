// ─────────────────────────────────────────────────────────────────────────────
// Shared animation presets — import from here, never inline configs.
// All values tuned for calm, spiritual feel on mid-range Android (60 fps).
// ─────────────────────────────────────────────────────────────────────────────

import {
  Easing,
  withSpring,
  withTiming,
  withDelay,
  withSequence,
  withRepeat,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated'

// ── Durations (ms) ────────────────────────────────────────────────────────────

export const duration = {
  fast: 150,
  normal: 250,
  slow: 400,
  verySlow: 600,
  reveal: 450,     // theme circular reveal
  stagger: 60,     // list item enter stagger step
} as const

// ── Easing presets ────────────────────────────────────────────────────────────

export const easing = {
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.cubic),
  inOut: Easing.inOut(Easing.cubic),
  elastic: Easing.out(Easing.back(1.5)),
  linear: Easing.linear,
} as const

// ── Spring presets ────────────────────────────────────────────────────────────

export const spring = {
  // Default — calm, low bounce
  default: {
    damping: 18,
    stiffness: 180,
    mass: 1,
  } satisfies WithSpringConfig,

  // Snappy — for quick feedback (tab pill, press scale)
  snappy: {
    damping: 22,
    stiffness: 280,
    mass: 0.8,
  } satisfies WithSpringConfig,

  // Bouncy — for celebratory moments (tasbeeh milestone)
  bouncy: {
    damping: 10,
    stiffness: 160,
    mass: 1,
  } satisfies WithSpringConfig,

  // Smooth — for full-player expand / modal
  smooth: {
    damping: 28,
    stiffness: 150,
    mass: 1.2,
  } satisfies WithSpringConfig,
} as const

// ── Timing presets ────────────────────────────────────────────────────────────

export const timing = {
  normal: {
    duration: duration.normal,
    easing: easing.out,
  } satisfies WithTimingConfig,

  fast: {
    duration: duration.fast,
    easing: easing.out,
  } satisfies WithTimingConfig,

  slow: {
    duration: duration.slow,
    easing: easing.out,
  } satisfies WithTimingConfig,

  reveal: {
    duration: duration.reveal,
    easing: easing.inOut,
  } satisfies WithTimingConfig,
} as const

// ── High-level animation factories ────────────────────────────────────────────

/** Fade in with optional upward translate — for list items entering */
export function fadeInDown(
  toValue: number,
  delayMs = 0,
  config: WithTimingConfig = timing.normal,
) {
  return withDelay(delayMs, withTiming(toValue, config))
}

/** Press scale — combines spring scale with snappy config */
export function pressScale(pressed: boolean) {
  return withSpring(pressed ? 0.96 : 1, spring.snappy)
}

/** Pulsing ring — repeating scale animation */
export function pulseLoop() {
  return withRepeat(
    withSequence(
      withTiming(1.15, { duration: 900, easing: easing.inOut }),
      withTiming(1.0, { duration: 900, easing: easing.inOut }),
    ),
    -1,
    true,
  )
}

/** Slide in from bottom (mini → full player) */
export function slideFromBottom(toValue: number) {
  return withSpring(toValue, spring.smooth)
}

/** Spinning loader */
export function spinLoop() {
  return withRepeat(
    withTiming(1, { duration: 1200, easing: easing.linear }),
    -1,
  )
}

/** Staggered entrance for N list items */
export function staggeredEnter(index: number, totalDelay = duration.stagger) {
  return index * totalDelay
}
