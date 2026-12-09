import { useEffect } from 'react'
import { requireOptionalNativeModule } from 'expo'

/**
 * Turns the screen sideways, edge to edge, for as long as a video screen is
 * open, and back upright after.
 *
 * Both modules are native: a phone still on a build from before they were
 * added has neither, and an update that imported them plainly would crash
 * there. So each is loaded only when its native half is present; without
 * it the screen simply stays upright.
 */
type Orientation = typeof import('expo-screen-orientation')
type NavBar = typeof import('expo-navigation-bar')

let orientation: Orientation | null = null
let navBar: NavBar | null = null
try {
  if (requireOptionalNativeModule('ExpoScreenOrientation')) orientation = require('expo-screen-orientation')
} catch { orientation = null }
try {
  if (requireOptionalNativeModule('ExpoNavigationBar')) navBar = require('expo-navigation-bar')
} catch { navBar = null }

/** Whether this build can turn the screen at all. */
export const canTurn = orientation != null

export function useLandscape(on = true): void {
  useEffect(() => {
    if (!on) return
    const o = orientation
    const n = navBar
    o?.lockAsync(o.OrientationLock.LANDSCAPE).catch(() => {})
    // The bar at the bottom out of the way too; a swipe brings it back for a moment.
    n?.setVisibilityAsync('hidden').catch(() => {})
    return () => {
      o?.lockAsync(o.OrientationLock.PORTRAIT_UP).catch(() => {})
      n?.setVisibilityAsync('visible').catch(() => {})
    }
  }, [on])
}
