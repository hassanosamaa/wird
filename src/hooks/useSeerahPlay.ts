import type { AudioItem } from '@/data'
import { usePlayer } from '@/contexts/PlayerContext'
import { SEERAH_AUDIO } from '@/seerahAudio'
import { useLastListen } from '@/store/lastListen'

/**
 * Playing the seerah's episodes, the same from their list, from the chapters
 * and from a chapter's page: the one left midway carries on from its place.
 */
export function useSeerahPlay() {
  const player = usePlayer()
  const entry = useLastListen((s) => s.entry)
  // The entry stands in for a place from before the seerah kept its own.
  const place = useLastListen((s) => s.seerah)
    ?? (entry ? { slug: entry.item.slug, position: entry.position, duration: entry.duration, done: false } : null)

  const isCurrent = (item: AudioItem) => player.current?.slug === item.slug
  /** Where an episode was left, unless it is the one loaded now. */
  const leftAt = (item: AudioItem) =>
    !isCurrent(item) && place?.slug === item.slug && !place.done ? place.position : undefined
  /** The episode the listener is at: the one loaded now, or else the last one heard. */
  const at = SEERAH_AUDIO.find(isCurrent) ?? SEERAH_AUDIO.find((it) => it.slug === place?.slug)
  /** How far into `at`, for showing: seconds and a share of the whole. */
  const reached = !at ? null
    : isCurrent(at) ? { seconds: player.currentTime, share: player.progress, done: false }
      : {
          seconds: place?.position ?? 0,
          share: place?.done ? 1 : place?.duration ? place.position / place.duration : 0,
          done: !!place?.done,
        }
  const play = (item: AudioItem) => {
    if (isCurrent(item)) return player.toggle()
    player.play(item, SEERAH_AUDIO, leftAt(item))
  }

  return { play, at, reached, isCurrent, isPlaying: (item: AudioItem) => isCurrent(item) && player.playing, leftAt }
}
