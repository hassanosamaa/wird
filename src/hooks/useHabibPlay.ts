import { useHabibEpisodes } from '@/habibAudio'
import { useSeriesPlay } from '@/hooks/useSeriesPlay'
import { useLastListen } from '@/store/lastListen'

/** Playing «الحبيب… كأنك تراه», the same from its list and for its card on the home page. */
export function useHabibPlay() {
  return useSeriesPlay(useHabibEpisodes().items, useLastListen((s) => s.habib))
}
