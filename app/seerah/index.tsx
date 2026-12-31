import React, { useEffect } from 'react'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { SEERAH_AUDIO, SEERAH_AUDIO_READER } from '@/seerahAudio'
import { refreshSeerahVideos, seerahVideoList, useSeerahVideos } from '@/seerahVideos'
import { HABIB_READER, HABIB_TITLE, refreshHabib, useHabibEpisodes } from '@/habibAudio'
import { useHabibPlay } from '@/hooks/useHabibPlay'
import { useSeerahPlay } from '@/hooks/useSeerahPlay'
import { useMarks } from '@/store/unlocks'
import { SEERAH_ART } from '@/libraryArt'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassRow } from '@/components/CoverPage'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Way {
  route: string
  icon: IconName
  title: string
  subtitle: string
  /** Being listened to now. */
  active?: boolean
}

/** The seerah's door: four ways into it, each on a page of its own. */
export default function SeerahScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const habib = useHabibEpisodes()
  const habibOn = useHabibPlay().at != null
  const audioOn = useSeerahPlay().at != null
  const films = seerahVideoList(useSeerahVideos()).length
  const done = Object.keys(useMarks(SEERAH_KEY, SEERAH.length)).length
  // Fetched here, so the counts are right and the pages open ready.
  useEffect(() => {
    void refreshSeerahVideos()
    void refreshHabib()
  }, [])

  const ways: Way[] = [
    { route: '/habib', icon: 'headphones', title: HABIB_TITLE, subtitle: `${HABIB_READER} · ${habib.count}`, active: habibOn },
    {
      route: '/seerah/read', icon: 'read', title: 'اقرا السيرة مع الأسئلة',
      subtitle: `${toArabicNum(SEERAH.length)} باب${done ? ` · خلّصت ${toArabicNum(done)}` : ' · وأسئلة على كل باب'}`,
    },
    {
      route: '/seerah/audio', icon: 'headphones', title: `السيرة بصوت ${SEERAH_AUDIO_READER}`,
      subtitle: `${toArabicNum(SEERAH_AUDIO.length)} حلقة`, active: audioOn,
    },
    { route: '/seerah/videos', icon: 'play', title: 'فيديوهات السيرة', subtitle: films ? `${toArabicNum(films)} فيديو` : 'قريبًا' },
  ]

  return (
    <CoverListPage
      cover={SEERAH_ART}
      gilt="rows"
      title={SEERAH_TITLE}
      meta="اقرا أو اسمع أو اتفرّج"
      data={ways}
      keyExtractor={(w) => w.route}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.title}
            subtitle={item.subtitle}
            active={item.active}
            leading={<Icon name={item.icon} size={24} color={colors.textSecondary} />}
            onPress={() => router.push(item.route as never)}
          />
        </Stagger>
      )}
    />
  )
}
