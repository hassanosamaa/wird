import type { AudioItem } from '@/data'
import { usePlayer } from '@/contexts/PlayerContext'
import { usePlayerTime } from '@/store/playerTime'
import { useLastListen, type SeriesPlace } from '@/store/lastListen'

/**
 * Playing a series of episodes, the same from every page that lists them:
 * the one left midway carries on from its place. `kept` is the series' own
 * place, held apart from whatever else was listened to since.
 */
export function useSeriesPlay(items: AudioItem[], kept: SeriesPlace | null) {
  const player = usePlayer()
  const entry = useLastListen((s) => s.entry)
  // The entry stands in for a place from before the series kept its own.
  const place = kept
    ?? (entry ? { slug: entry.item.slug, position: entry.position, duration: entry.duration, done: false } : null)

  const isCurrent = (item: AudioItem) => player.current?.slug === item.slug
  /** Where an episode was left, unless it is the one loaded now. */
  const leftAt = (item: AudioItem) =>
    !isCurrent(item) && place?.slug === item.slug && !place.done ? place.position : undefined
  /** The episode the listener is at: the one loaded now, or else the last one heard. */
  const at = items.find(isCurrent) ?? items.find((it) => it.slug === place?.slug)
  const time = usePlayerTime(!!at && isCurrent(at))
  /** How far into `at`, for showing: seconds and a share of the whole. */
  const reached = !at ? null
    : isCurrent(at) ? { seconds: time.currentTime, share: time.progress, done: false }
      : {
          seconds: place?.position ?? 0,
          share: place?.done ? 1 : place?.duration ? place.position / place.duration : 0,
          done: !!place?.done,
        }
  const play = (item: AudioItem) => {
    if (isCurrent(item)) return player.toggle()
    player.play(item, items, leftAt(item))
  }

  return { play, at, reached, isCurrent, isPlaying: (item: AudioItem) => isCurrent(item) && player.playing, leftAt }
}
