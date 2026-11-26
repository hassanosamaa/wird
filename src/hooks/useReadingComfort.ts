import { useEffect, useState } from 'react'
import {
  activateKeepAwakeAsync, deactivateKeepAwake, isAvailableAsync,
} from 'expo-keep-awake'

type BrightnessModule = typeof import('expo-brightness')

/**
 * Loaded on demand for the same reason as the notifications module: a missing
 * native side throws at import, and a comfort setting must never be able to
 * take the reader down with it.
 */
let brightnessModule: BrightnessModule | null | undefined
function loadBrightness(): BrightnessModule | null {
  if (brightnessModule !== undefined) return brightnessModule
  try {
    brightnessModule = require('expo-brightness') as BrightnessModule
  } catch {
    brightnessModule = null
  }
  return brightnessModule
}
import { getPrayerTimes, type PrayerTimings } from '@/api'
import { useQuranStore } from '@/store/quran'

const KEEP_AWAKE_TAG = 'quran-reader'

/**
 * Takes the lock and releases it in order.
 *
 * Both halves act on one tag, so a release that overtakes its own lock leaves
 * the screen held on for good, and a release that arrives before the lock
 * exists is what the native side warns about. Chaining every call through one
 * promise keeps them in the order they were asked for, whatever React does
 * with the effect around them.
 */
let keepAwakeQueue: Promise<void> = Promise.resolve()

function queueKeepAwake(step: () => void | Promise<void>): Promise<void> {
  keepAwakeQueue = keepAwakeQueue.then(step, step).then(
    () => {},
    // A lock is a comfort, never a requirement: a device that refuses one
    // should still turn the page.
    () => {}
  )
  return keepAwakeQueue
}

/**
 * Holds the screen on while a page is open. Reading is the one place in the
 * app where the user can go minutes without touching anything, so the usual
 * display timeout fights them.
 */
export function useKeepAwakeWhile(active: boolean) {
  useEffect(() => {
    if (!active) return

    // Only a lock that was actually taken out is given back. Releasing one the
    // native side never registered logs 'the wake lock has not activated yet'.
    let held = false

    queueKeepAwake(async () => {
      // On web this resolves without taking a lock when there is no DOM to
      // take one against, so what the platform reports is trusted over the
      // call having returned.
      await activateKeepAwakeAsync(KEEP_AWAKE_TAG)
      held = await isAvailableAsync().catch(() => false)
    })

    return () => {
      // The promise is handed back to the queue rather than dropped. On web a
      // release the browser never registered rejects, and expo-keep-awake's
      // own hook catches that same rejection; left floating it surfaces as
      // 'the wake lock with tag quran-reader has not activated yet'.
      queueKeepAwake(() => {
        if (!held) return
        held = false
        return deactivateKeepAwake(KEEP_AWAKE_TAG)
      })
    }
  }, [active])
}

/** "19:42" or "19:42 (EET)" -> minutes since midnight, or null. */
function toMinutes(time: string | undefined): number | null {
  if (!time) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/**
 * How warm to tint the page, 0 to 1.
 *
 * On 'auto' the tint follows the sun rather than the clock: it fades in over
 * the half hour around Maghrib and fades out again at Sunrise, so the shift is
 * never an abrupt switch mid-page. Falls back to fixed hours when prayer times
 * are unavailable.
 */
export function useNightShift(): number {
  const { nightShift, nightShiftStrength } = useQuranStore()
  const [timings, setTimings] = useState<PrayerTimings | null>(null)
  const [, forceTick] = useState(0)

  useEffect(() => {
    if (nightShift !== 'auto') return
    let alive = true
    getPrayerTimes().then((t) => { if (alive) setTimings(t) }).catch(() => {})
    return () => { alive = false }
  }, [nightShift])

  // Re-evaluate every minute so the fade actually moves while the page is open.
  useEffect(() => {
    if (nightShift !== 'auto') return
    const id = setInterval(() => forceTick((n) => n + 1), 60_000)
    return () => clearInterval(id)
  }, [nightShift])

  if (nightShift === 'off') return 0
  if (nightShift === 'on') return nightShiftStrength

  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const sunset = toMinutes(timings?.Maghrib) ?? 18 * 60
  const sunrise = toMinutes(timings?.Sunrise) ?? 6 * 60

  const FADE = 30 // minutes of ramp on each side

  // Dusk: ramp up across the half hour that follows Maghrib.
  if (mins >= sunset && mins < sunset + FADE) {
    return nightShiftStrength * ((mins - sunset) / FADE)
  }
  // Dawn: ramp down across the half hour that precedes Sunrise.
  if (mins > sunrise - FADE && mins <= sunrise) {
    return nightShiftStrength * ((sunrise - mins) / FADE)
  }
  // Night runs from dusk to dawn, crossing midnight.
  const isNight = sunset < sunrise
    ? mins >= sunset + FADE || mins <= sunrise - FADE
    : mins >= sunset + FADE && mins <= sunrise - FADE
  return isNight ? nightShiftStrength : 0
}

/**
 * Applies a reading brightness while a screen is open and hands the display
 * back to the system on the way out, so the override never leaks into the
 * rest of the phone. A refused permission is not worth interrupting reading
 * for, so it fails quietly.
 */
export function useReaderBrightness(level: number | null) {
  useEffect(() => {
    if (level == null) return
    let restored = false

    const B = loadBrightness()
    if (!B) return

    ;(async () => {
      try {
        // The window's own brightness needs no permission. Asking for one
        // sent Android to its "modify system settings" page, which is about
        // the phone's brightness, not this screen's — and is never granted.
        if (restored) return
        await B.setBrightnessAsync(level)
      } catch {}
    })()

    return () => {
      restored = true
      B.restoreSystemBrightnessAsync().catch(() => {})
    }
  }, [level])
}
