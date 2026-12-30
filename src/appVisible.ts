import { AppState } from 'react-native'

/**
 * Whether the app is on screen.
 *
 * Asked before anything that ticks — where a recitation is, how much of a
 * file is down — redraws. While the app is in the background Android stops
 * applying changes to the screen but goes on queueing them, so hours of
 * listening with the phone locked left thousands waiting, and coming back
 * froze the app until every one had been carried out.
 */
let visible = AppState.currentState !== 'background'
const listeners = new Set<() => void>()

AppState.addEventListener('change', (state) => {
  const next = state !== 'background'
  if (next === visible) return
  visible = next
  if (visible) listeners.forEach((f) => f())
})

export const appVisible = () => visible

/** Calls `f` each time the app comes back on screen. */
export function onAppVisible(f: () => void): () => void {
  listeners.add(f)
  return () => { listeners.delete(f) }
}
