import { useSeriesPlay } from '@/hooks/useSeriesPlay'
import { SEERAH_AUDIO } from '@/seerahAudio'
import { useLastListen } from '@/store/lastListen'

/** Playing the seerah's episodes, the same from their list, from the chapters and from a chapter's page. */
export function useSeerahPlay() {
  return useSeriesPlay(SEERAH_AUDIO, useLastListen((s) => s.seerah))
}
