import { useSyncExternalStore } from 'react'
import { appVisible, onAppVisible } from '@/appVisible'

/**
 * Where the player is in its track, reported twice a second.
 *
 * Held apart from the rest of the player's state: only what shows the place
 * redraws with it, not every page that has a play button. And what is shown
 * stands still while the app is in the background (see appVisible), catching
 * up in one step on the way back.
 */
export interface PlayerTime {
  /** Seconds. */
  currentTime: number
  /** Seconds. */
  duration: number
  /** 0–1. */
  progress: number
}

const ZERO: PlayerTime = { currentTime: 0, duration: 0, progress: 0 }

/** The player's own latest report. */
let live = ZERO
/** The latest one the screen was given. */
let shown = ZERO
const liveListeners = new Set<() => void>()
const shownListeners = new Set<() => void>()

function show() {
  if (shown === live) return
  shown = live
  shownListeners.forEach((f) => f())
}
onAppVisible(show)

export function setPlayerTime(next: Partial<PlayerTime>) {
  live = { ...live, ...next }
  liveListeners.forEach((f) => f())
  if (appVisible()) show()
}

/** Seconds into the track, right now. */
export const playerSeconds = () => live.currentTime

export const resetPlayerTime = () => setPlayerTime(ZERO)

const subscribeLive = (f: () => void) => { liveListeners.add(f); return () => { liveListeners.delete(f) } }
const subscribeShown = (f: () => void) => { shownListeners.add(f); return () => { shownListeners.delete(f) } }
const subscribeNone = () => () => {}

/**
 * The place, for showing. With `on` false it stays at zero and redraws
 * nothing: for a row whose track is not the one playing.
 */
export function usePlayerTime(on = true): PlayerTime {
  return useSyncExternalStore(on ? subscribeShown : subscribeNone, () => (on ? shown : ZERO))
}

/** Something worked out from the place, redrawing only when the answer changes. */
export function usePlayerTimeValue<T extends string | number | boolean | null>(pick: (t: PlayerTime) => T): T {
  return useSyncExternalStore(subscribeShown, () => pick(shown))
}

/**
 * The place as it really is, in the background too: for what acts on the
 * sound itself, such as repeating an ayah with the phone locked. Never for
 * showing. Off, it costs nothing.
 */
export function useLivePlayerTime(on: boolean): number {
  return useSyncExternalStore(on ? subscribeLive : subscribeNone, () => (on ? live.currentTime : 0))
}
