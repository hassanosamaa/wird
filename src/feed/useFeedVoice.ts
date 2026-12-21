import { useCallback, useEffect, useRef, useState } from 'react'
import { createAudioPlayer, type AudioStatus } from 'expo-audio'

type Player = ReturnType<typeof createAudioPlayer>

/**
 * The feed's own small voice: one short clip at a time (an ayah, a tajweed
 * example), from a file on the phone. Not a track for the player bar, the
 * way the tajweed lessons' voice is not; the main player is paused first.
 * Starting another post's clip stops the one before.
 */
export function useFeedVoice(pauseMain: () => void) {
  const playerRef = useRef<Player | null>(null)
  const subRef = useRef<{ remove: () => void } | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  /** How far through the clip, 0–1, for the waveform. */
  const [progress, setProgress] = useState(0)

  const stop = useCallback(() => {
    subRef.current?.remove()
    subRef.current = null
    const p = playerRef.current
    playerRef.current = null
    if (p) {
      try { p.pause() } catch { /* released */ }
      try { p.remove() } catch { /* released */ }
    }
    setPlaying(null)
    setProgress(0)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback((key: string, uri: string) => {
    stop()
    pauseMain()
    const player = createAudioPlayer({ uri })
    playerRef.current = player
    let armed = false
    subRef.current = player.addListener('playbackStatusUpdate', (st: AudioStatus) => {
      if (st.playing) armed = true
      if (st.duration > 0) setProgress(Math.min(1, st.currentTime / st.duration))
      if (st.didJustFinish && armed) stop()
    })
    setPlaying(key)
    player.play()
  }, [stop, pauseMain])

  return { playing, progress, play, stop }
}
