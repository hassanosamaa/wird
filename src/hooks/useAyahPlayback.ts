import { useCallback, useEffect, useRef, useState } from 'react'
import { getReciters } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { useSurahTimings } from '@/hooks/useAyatTiming'
import { surahAudioItem } from '@/recitation'
import { resolveChoice, moshafHasSurah } from '@/components/ReciterPicker'

export type PlayOutcome = 'ok' | 'no-reciter' | 'no-timing' | 'failed'
export type PlayState = 'idle' | 'loading'

/**
 * Plays a surah from a chosen ayah, in the voice picked in settings.
 *
 * The catalogue serves one file per surah rather than per ayah, so starting
 * mid-surah means playing the file and seeking to the ayah's recorded start.
 * Those timings only load once the track is the current one, so the seek is
 * queued and carried out when they arrive.
 */
export function useAyahPlayback(
  surahId: number,
  reciterId: number | null,
  moshafId: number | null
) {
  const { play, seekTo, current } = usePlayer()
  const { timings, isThisSurah } = useSurahTimings(surahId)

  const [playState, setPlayState] = useState<PlayState>('idle')
  const pendingAyah = useRef<number | null>(null)

  useEffect(() => {
    const target = pendingAyah.current
    if (target == null || !isThisSurah || timings.length === 0) return

    const hit = timings.find((t) => Number(t.ayah ?? 0) === target)
    pendingAyah.current = null
    setPlayState('idle')
    if (!hit) return

    seekTo(Number(hit.start_time ?? 0) / 1000)
  }, [timings, isThisSurah, seekTo])

  /**
   * Plays a surah from an ayah in a named voice.
   *
   * The reciter is a parameter rather than the one from settings, because
   * the reader offers the teaching mushaf alongside whoever is chosen
   * there, and both go through the same seek-to-the-ayah path.
   */
  const playWith = useCallback(
    async (
      ayahNum: number,
      withReciterId: number | null,
      withMoshafId: number | null,
    ): Promise<PlayOutcome> => {
      if (withReciterId == null) return 'no-reciter'

      setPlayState('loading')
      try {
        const reciters = await getReciters({ language: 'ar' })
        const choice = resolveChoice(reciters, withReciterId, withMoshafId)
        if (!choice) { setPlayState('idle'); return 'no-reciter' }
        if (!moshafHasSurah(choice.moshaf, surahId)) {
          setPlayState('idle')
          return 'failed'
        }

        // The same builder the listening sheet offers for download, so the
        // file played and the file saved are one and the same.
        const item = surahAudioItem(choice.reciter, choice.moshaf, surahId)
        // Restarting a track that is already playing would lose the position,
        // so the file is only started when it is not the current one.
        if (current?.slug !== item.slug) play(item)

        // The seek runs once timings for this track have loaded.
        pendingAyah.current = ayahNum

        // Timings already in hand mean the effect above will not re-run on its
        // own, so the seek is done here instead.
        const hit = timings.find((t) => Number(t.ayah ?? 0) === ayahNum)
        if (hit && current?.slug === item.slug) {
          pendingAyah.current = null
          setPlayState('idle')
          seekTo(Number(hit.start_time ?? 0) / 1000)
          return 'ok'
        }

        return 'ok'
      } catch {
        setPlayState('idle')
        pendingAyah.current = null
        return 'failed'
      }
    },
    [surahId, current?.slug, play, seekTo, timings]
  )

  /** The same, in the voice chosen in settings. */
  const playFromAyah = useCallback(
    (ayahNum: number) => playWith(ayahNum, reciterId, moshafId),
    [playWith, reciterId, moshafId]
  )

  return { playFromAyah, playWith, playState }
}
