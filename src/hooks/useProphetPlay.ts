import { usePlayer } from '@/contexts/PlayerContext'
import { PROPHET_AUDIO, PROPHET_STORIES, type ProphetStory } from '@/prophetStories'
import { useLastListen } from '@/store/lastListen'

/**
 * Playing the prophets' lessons, the same from the list and from a story's
 * page. They run past an hour, so the one left midway carries on from there.
 */
export function useProphetPlay() {
  const player = usePlayer()
  const last = useLastListen((s) => s.entry)
  const current = PROPHET_STORIES.find((p) => p.item.slug === player.current?.slug)
  const resume = current ? undefined : PROPHET_STORIES.find((p) => p.item.slug === last?.item.slug)

  const play = (story: ProphetStory) => {
    if (story === current) return player.toggle()
    player.play(story.item, PROPHET_AUDIO, story === resume ? last?.position : undefined)
  }

  return { play, current, playing: player.playing, resume, last }
}
