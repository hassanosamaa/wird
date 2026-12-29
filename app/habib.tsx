import React, { useEffect, useMemo } from 'react'
import { EpisodesPage } from '@/components/EpisodesPage'
import type { AudioSeries } from '@/components/SeriesActions'
import { HABIB_READER, HABIB_TITLE, refreshHabib, useHabibEpisodes } from '@/habibAudio'
import { useHabibPlay } from '@/hooks/useHabibPlay'
import { HABIB_ART } from '@/libraryArt'

/** «الحبيب… كأنك تراه»: the podcast's episodes, opened from its card on the home page. */
export default function HabibScreen() {
  const { items, bytesOf, count } = useHabibEpisodes()
  const series = useMemo<AudioSeries>(() => ({ id: 'habib', items, bytesOf }), [items, bytesOf])
  useEffect(() => { void refreshHabib() }, [])
  return (
    <EpisodesPage
      series={series}
      playing={useHabibPlay()}
      cover={HABIB_ART}
      title={HABIB_TITLE}
      reader={HABIB_READER}
      count={count}
    />
  )
}
