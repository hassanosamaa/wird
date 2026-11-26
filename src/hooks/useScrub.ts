import type React from 'react'
import { useRef, useState } from 'react'
import { View, type GestureResponderEvent } from 'react-native'

/**
 * Dragging along a bar to choose a point in it.
 *
 * Two things made the seek bar jump under a finger. The touch was read with
 * `locationX`, which is measured from whichever piece of the bar happens to
 * be under the finger — the track, the filled part, the knob — so the same
 * spot gave different answers as it moved. And every move seeked the audio,
 * a slow call whose progress reports then dragged the bar back to where the
 * audio still was.
 *
 * Here the finger is read against the whole bar's place on screen, the bar
 * follows the finger on its own while it is down, and the choice is made
 * once, when it lifts. `live` hands over every move as well, for something
 * cheap to follow such as the volume.
 */
export function useScrub(onCommit: (fraction: number) => void, live = false) {
  const ref = useRef<React.ComponentRef<typeof View>>(null)
  const box = useRef({ x: 0, w: 0 })
  const [drag, setDrag] = useState<number | null>(null)
  const last = useRef<number | null>(null)
  /**
   * Where the finger let go, kept on the bar for a moment: the seek takes a
   * beat to land, and until it does the audio still reports the old place,
   * which flicked the bar back before it jumped forward again.
   */
  const [held, setHeld] = useState<number | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const measure = () => {
    ref.current?.measureInWindow((x, _y, w) => { box.current = { x, w } })
  }

  const at = (e: GestureResponderEvent) => {
    const { x, w } = box.current
    if (w <= 0) return 0
    // Measured from the bar's right edge on the screen, which is where it
    // fills from (styled with 'start'). Asking I18nManager.isRTL got this
    // backwards on the phone, so dragging right moved left; the touch and
    // the measurement are in real screen pixels, never mirrored.
    return Math.max(0, Math.min(1, (x + w - e.nativeEvent.pageX) / w))
  }

  const move = (e: GestureResponderEvent) => {
    const f = at(e)
    last.current = f
    setDrag(f)
    if (live) onCommit(f)
  }

  const end = (e?: GestureResponderEvent) => {
    const f = e ? at(e) : last.current
    last.current = null
    setDrag(null)
    if (f == null) return
    onCommit(f)
    if (!live) {
      setHeld(f)
      if (holdTimer.current) clearTimeout(holdTimer.current)
      holdTimer.current = setTimeout(() => setHeld(null), 900)
    }
  }

  return {
    ref,
    /** Where the finger is, 0–1, while it is down; null otherwise. */
    drag,
    /** What the bar should show instead of the real value, if anything. */
    shown: drag ?? held,
    handlers: {
      onLayout: measure,
      onStartShouldSetResponder: () => true,
      onMoveShouldSetResponder: () => true,
      // Holding the bar should not hand the touch to a scroll or a swipe.
      onResponderTerminationRequest: () => false,
      onResponderGrant: (e: GestureResponderEvent) => { measure(); move(e) },
      onResponderMove: move,
      onResponderRelease: (e: GestureResponderEvent) => end(e),
      onResponderTerminate: () => end(),
    },
  }
}
