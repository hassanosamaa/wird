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
  const last = useLastListen((s) => s.entry)

  const isCurrent = (item: AudioItem) => player.current?.slug === item.slug
  /** Where an episode was left, unless it is the one loaded now. */
  const leftAt = (item: AudioItem) =>
    !isCurrent(item) && last?.item.slug === item.slug ? last.position : undefined
  const play = (item: AudioItem) => {
    if (isCurrent(item)) return player.toggle()
    player.play(item, SEERAH_AUDIO, leftAt(item))
  }

  return { play, isCurrent, isPlaying: (item: AudioItem) => isCurrent(item) && player.playing, leftAt }
}
