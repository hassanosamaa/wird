import React, { useEffect } from 'react'
import { StyleSheet, View, type ImageSourcePropType } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { SEERAH_AUDIO, SEERAH_AUDIO_READER } from '@/seerahAudio'
import { refreshSeerahVideos, seerahVideoList, useSeerahVideos } from '@/seerahVideos'
import { HABIB_READER, HABIB_TITLE, refreshHabib, useHabibEpisodes } from '@/habibAudio'
import { useHabibPlay } from '@/hooks/useHabibPlay'
import { useSeerahPlay } from '@/hooks/useSeerahPlay'
import { useHabibDone } from '@/store/habibDone'
import { useLibraryNews } from '@/store/news'
import { useSeerahDone } from '@/store/seerahDone'
import { useMarks } from '@/store/unlocks'
import { SEERAH_ART, SEERAH_AUDIO_ART, SEERAH_HABIB_ART, SEERAH_READ_ART, SEERAH_VIDEOS_ART } from '@/libraryArt'
import { Stagger } from '@/components/ui'
import { CoverListPage } from '@/components/CoverPage'
import { SHELF_GAP, ShelfCard } from '@/components/ShelfCard'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** What a card says of how much is finished, or `none` while nothing is. */
const finished = (n: number, total: number, none: string) =>
  !n ? none : ` · خلّصت ${n === total ? 'الكل' : toArabicNum(n)}`

interface Way {
  route: string
  art: ImageSourcePropType
  title: string
  subtitle: string
  /** Being listened to now. */
  active?: boolean
}

/** The seerah's door: four ways into it as picture cards, two by two, each on a page of its own. */
export default function SeerahScreen() {
  const router = useRouter()
  const news = useLibraryNews()
  const habib = useHabibEpisodes()
  const habibOn = useHabibPlay().at != null
  const audioOn = useSeerahPlay().at != null
  const listed = useSeerahVideos()
  const videos = seerahVideoList(listed)
  const films = videos.length
  const habibMarks = useHabibDone((st) => st.done)
  const marks = useSeerahDone((st) => st.done)
  const habibDone = habib.items.filter((it) => habibMarks[it.slug] != null).length
  const audioDone = SEERAH_AUDIO.filter((it) => marks[it.slug] != null).length
  const filmsDone = videos.filter((x) => marks[listed.videos[x.key]] != null).length
  const done = Object.keys(useMarks(SEERAH_KEY, SEERAH.length)).length
  // Fetched here, so the counts are right and the pages open ready.
  useEffect(() => {
    void refreshSeerahVideos()
    void refreshHabib()
  }, [])

  const ways: Way[] = [
    { route: '/habib', art: SEERAH_HABIB_ART, title: HABIB_TITLE, subtitle: habibDone ? `${habib.count}${finished(habibDone, habib.items.length, '')}` : `${HABIB_READER} · ${habib.count}`, active: habibOn },
    {
      route: '/seerah/read', art: SEERAH_READ_ART, title: 'اقرا السيرة مع الأسئلة',
      subtitle: `${toArabicNum(SEERAH.length)} باب${finished(done, SEERAH.length, ' · وأسئلة على كل باب')}`,
    },
    {
      route: '/seerah/audio', art: SEERAH_AUDIO_ART, title: `السيرة بصوت ${SEERAH_AUDIO_READER}`,
      subtitle: `${toArabicNum(SEERAH_AUDIO.length)} حلقة${finished(audioDone, SEERAH_AUDIO.length, '')}`, active: audioOn,
    },
    { route: '/seerah/videos', art: SEERAH_VIDEOS_ART, title: 'فيديوهات السيرة', subtitle: films ? `${toArabicNum(films)} فيديو${finished(filmsDone, films, '')}` : 'قريبًا' },
  ]

  return (
    <CoverListPage
      cover={SEERAH_ART}
      title={SEERAH_TITLE}
      meta="اقرا أو اسمع أو اتفرّج"
      data={ways}
      keyExtractor={(w) => w.route}
      numColumns={2}
      columnWrapperStyle={s.columns}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <ShelfCard
            title={item.title}
            subtitle={item.subtitle}
            active={item.active}
            art={item.art}
            tag={news.some((n) => n.route === item.route) ? 'جديد' : undefined}
            onPress={() => router.push(item.route as never)}
          />
        </Stagger>
      )}
    />
  )
}

const s = StyleSheet.create({
  columns: { gap: SHELF_GAP },
  sep: { height: SHELF_GAP },
})
