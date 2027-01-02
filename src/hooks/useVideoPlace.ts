import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { VideoPlayer } from 'expo-video'
import { useVideoPlaces } from '@/store/videoPlace'

/** How far the video runs, in seconds, before its place is written down again. */
const EVERY = 5

/**
 * Opens a video where it was left, and keeps its place as it plays. `url` is
 * what it goes by; null for what has no place to keep, like a live broadcast.
 */
export function useVideoPlace(player: VideoPlayer, url: string | null | undefined) {
  useEffect(() => {
    if (!url) return
    let position = 0
    let duration = 0
    let written = 0
    // Until the video is loaded and moved to its place, its time says nothing.
    let placed = false
    let gone = false

    const write = () => {
      if (!placed) return
      written = position
      useVideoPlaces.getState().save(url, position, duration)
    }

    const place = () => {
      if (gone || placed) return
      if (!position) position = useVideoPlaces.getState().places[url]?.position ?? 0
      try {
        if (position > 0) player.currentTime = position
        duration = player.duration
      } catch { return /* released */ }
      written = position
      placed = true
    }
    let offHydrated: (() => void) | undefined
    const whenKnown = () => {
      if (useVideoPlaces.persist.hasHydrated()) place()
      else offHydrated ??= useVideoPlaces.persist.onFinishHydration(place)
    }

    player.timeUpdateEventInterval = 1
    const subs = [
      // Loaded anew after the net dropped, it goes back to where it was.
      player.addListener('sourceChange', () => { placed = false }),
      player.addListener('sourceLoad', whenKnown),
      // The web player says only this.
      player.addListener('statusChange', ({ status }) => { if (status === 'readyToPlay') whenKnown() }),
      player.addListener('timeUpdate', ({ currentTime }) => {
        if (!placed) return
        position = currentTime
        try { duration = player.duration || duration } catch { /* released */ }
        if (Math.abs(position - written) >= EVERY) write()
      }),
      player.addListener('playingChange', ({ isPlaying }) => { if (!isPlaying) write() }),
      player.addListener('playToEnd', () => { position = duration; write() }),
      AppState.addEventListener('change', (state) => { if (state !== 'active') write() }),
    ]
    if (player.status === 'readyToPlay') whenKnown()

    return () => {
      write()
      gone = true
      offHydrated?.()
      subs.forEach((x) => x.remove())
    }
  }, [player, url])
}
