import React, { useEffect, useMemo } from 'react'
import { HabibLearnButton } from '@/components/HabibLearnButton'
import { HabibScene } from '@/components/HabibScene'
import { PodcastPage } from '@/components/PodcastPage'
import type { AudioSeries } from '@/components/SeriesActions'
import type { AudioItem } from '@/data'
import { HABIB_READER, HABIB_TITLE, refreshHabib, useHabibEpisodes } from '@/habibAudio'
import { useHabibPlay } from '@/hooks/useHabibPlay'
import { HABIB_ART } from '@/libraryArt'
import { useHabibDone } from '@/store/habibDone'
import { useSeesNews } from '@/store/news'

const art = (width: number, height: number) => <HabibScene shot="cover" width={width} height={height} />

const learn = (item: AudioItem) => <HabibLearnButton item={item} />

/** «الحبيب… كأنك تراه»: the podcast's page, opened from its card on the home page. */
export default function HabibScreen() {
  const { items, bytesOf, secondsOf, count } = useHabibEpisodes()
  const series = useMemo<AudioSeries>(() => ({ id: 'habib', items, bytesOf }), [items, bytesOf])
  useEffect(() => { void refreshHabib() }, [])
  useSeesNews('habib')
  const { done, toggle } = useHabibDone()
  return (
    <PodcastPage
      series={series}
      playing={useHabibPlay()}
      secondsOf={secondsOf}
      cover={HABIB_ART}
      art={art}
      title={HABIB_TITLE}
      host={HABIB_READER}
      count={count}
      done={done}
      onToggleDone={toggle}
      under={learn}
    />
  )
}
