import React from 'react'
import { EpisodesPage } from '@/components/EpisodesPage'
import type { AudioSeries } from '@/components/SeriesActions'
import { useSeerahPlay } from '@/hooks/useSeerahPlay'
import { SEERAH_ART } from '@/libraryArt'
import { SEERAH_AUDIO, SEERAH_AUDIO_READER, SEERAH_AUDIO_TITLE, seerahAudioBytes } from '@/seerahAudio'
import { useSeesNews } from '@/store/news'
import { useSeerahDone } from '@/store/seerahDone'

const SERIES: AudioSeries = { id: 'seerah', items: SEERAH_AUDIO, bytesOf: seerahAudioBytes }

/** The seerah to listen to: thirty episodes. */
export default function SeerahAudioScreen() {
  useSeesNews('seerah-audio')
  const { done, toggle } = useSeerahDone()
  return (
    <EpisodesPage
      series={SERIES}
      playing={useSeerahPlay()}
      cover={SEERAH_ART}
      title={SEERAH_AUDIO_TITLE}
      reader={SEERAH_AUDIO_READER}
      count="٣٠ حلقة"
      done={done}
      onToggleDone={toggle}
    />
  )
}
