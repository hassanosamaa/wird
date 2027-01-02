import React, { useEffect, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { refreshSeerahVideos, seerahVideoList, useSeerahVideos, type SeerahVideo } from '@/seerahVideos'
import { EmptyState, Stagger } from '@/components/ui'
import { HeaderAction } from '@/components/ui/ScreenHeader'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { ContinueCard } from '@/components/ContinueCard'
import { DoneCheck } from '@/components/DoneCheck'
import { RowIcon } from '@/components/EpisodesPage'
import { showAlert } from '@/components/AppAlert'
import { askDownload } from '@/downloadConsent'
import { SEERAH_ART } from '@/libraryArt'
import { formatBytes } from '@/services/offlineAudio'
import {
  deleteAllSeerahVideos, deleteSeerahVideo, downloadSeerahVideos, localVideo, stopAllSeerahVideos, stopSeerahVideo,
  useSeerahVideoFiles,
} from '@/services/seerahVideoFiles'
import { canStoreFiles } from '@/services/storage'
import { useSeesNews } from '@/store/news'
import { useSeerahDone } from '@/store/seerahDone'
import { useVideoPlaces } from '@/store/videoPlace'
import { clock } from '@/prophetStories'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const percent = (at: number) => `${toArabicNum(Math.floor(at * 100))}٪`

/** The seerah to watch: its videos in order, each kept on the phone by itself or all at once. */
export default function SeerahVideosScreen() {
  const listed = useSeerahVideos()
  const { videos } = listed
  useEffect(() => { void refreshSeerahVideos() }, [])
  useSeesNews('videos')
  const list = useMemo(() => seerahVideoList(listed), [listed])
  const links = useMemo(() => list.map((x) => videos[x.key]), [list, videos])
  const note = useNote(links)
  const done = useSeerahDone((st) => st.done)
  const finished = links.filter((url) => done[url] != null).length

  return (
    <CoverListPage
      cover={SEERAH_ART}
      gilt="rows"
      title="فيديوهات السيرة"
      right={list.length && canStoreFiles() ? <DownloadAll links={links} /> : undefined}
      meta={!list.length ? 'قريبًا إن شاء الله'
        : `${toArabicNum(list.length)} فيديو · ${finished ? `خلّصت ${finished === list.length ? 'كلها' : toArabicNum(finished)}` : 'اتفرّج على اللي تحبه'}`}
      note={note}
      data={list}
      ListHeaderComponent={<LeftOff list={list} videos={videos} />}
      keyExtractor={(x) => x.key}
      ListEmptyComponent={<EmptyState icon="play" title="قريبًا" hint="فيديوهات السيرة بتتجهّز، وأول ما تنزل هتلاقيها هنا." />}
      renderItem={({ item, index }) => (
        <Stagger index={Math.min(index, 8)}>
          <VideoRow item={item} url={videos[item.key]} />
        </Stagger>
      )}
    />
  )
}

/** The video left midway last, and how far it got. */
function LeftOff({ list, videos }: { list: SeerahVideo[]; videos: Record<string, string> }) {
  const router = useRouter()
  const places = useVideoPlaces((st) => st.places)
  const item = list
    .filter((x) => places[videos[x.key]])
    .sort((a, b) => places[videos[b.key]].at - places[videos[a.key]].at)[0]
  const place = item && places[videos[item.key]]
  return (
    <View style={s.head}>
      {item && place ? (
        <ContinueCard
          icon="play"
          kicker="كمّل الفرجة"
          title={item.title}
          line={`${clock(place.position)} من ${clock(place.duration)}`}
          progress={place.position / place.duration}
          onPress={() => router.push(`/seerah/video?id=${Number(item.key) - 1}` as never)}
        />
      ) : null}
    </View>
  )
}

/** The links whose video is on the phone. */
function useHere(links: string[]): string[] {
  const saved = useSeerahVideoFiles((st) => st.saved)
  return useMemo(() => links.filter((url) => saved[url] && localVideo(url)), [links, saved])
}

/** The cover's small line: the download as it goes, else how many are on the phone. */
function useNote(links: string[]): string | undefined {
  const here = useHere(links).length
  const waiting = useSeerahVideoFiles((st) => st.queue.length)
  const at = useSeerahVideoFiles((st) => st.progress[st.queue[0]] ?? -1)
  if (waiting) {
    return [
      waiting > 1 ? `بيحمّل فيديو، و${toArabicNum(waiting - 1)} في الانتظار` : 'بيحمّل فيديو',
      at >= 0 ? percent(at) : null,
      here ? `متحمّل ${toArabicNum(here)} من ${toArabicNum(links.length)}` : null,
    ].filter(Boolean).join(' · ')
  }
  if (!here) return undefined
  return here === links.length ? 'متحمّل كله' : `متحمّل ${toArabicNum(here)} من ${toArabicNum(links.length)}`
}

/** A video: pressed, it plays; the icon at its end keeps it on the phone, and its small line says where that is. */
function VideoRow({ item, url }: { item: SeerahVideo; url: string }) {
  const router = useRouter()
  const { colors } = useTokens()
  const file = useSeerahVideoFiles((st) => st.saved[url])
  const queued = useSeerahVideoFiles((st) => st.queue.includes(url))
  const progress = useSeerahVideoFiles((st) => st.progress[url])
  const error = useSeerahVideoFiles((st) => st.error[url])
  const done = useSeerahDone((st) => st.done[url] != null)
  const toggleDone = useSeerahDone((st) => st.toggle)
  const place = useVideoPlaces((st) => st.places[url])
  const here = useMemo(() => !!file && !!localVideo(url), [file, url])

  const status = here ? `تم التحميل · ${formatBytes(file.size)}`
    : progress != null ? (progress >= 0 ? `بيتحمّل · ${percent(progress)}` : 'بيتحمّل…')
      : queued ? 'في انتظار التحميل'
        : error

  const onSave = async () => {
    if (queued) return stopSeerahVideo(url)
    if (here) {
      showAlert('حذف الفيديو من الموبايل؟', `«${item.title}» هيفضل متاح تتفرّج عليه بالنت، وتقدر تحمّله تاني في أي وقت.`, [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: () => deleteSeerahVideo(url) },
      ])
      return
    }
    if (await askDownload({ what: `«${item.title}»`, url, note: 'الأفضل تكون على واي فاي.' })) downloadSeerahVideos([url])
  }

  return (
    <GlassRow
      title={item.title}
      subtitle={[place && `وقفت عند ${clock(place.position)} من ${clock(place.duration)}`, status].filter(Boolean).join(' · ') || undefined}
      // While it downloads the line is the download's.
      progress={progress != null ? (progress >= 0 ? progress : undefined) : place ? place.position / place.duration : undefined}
      leading={<GlassNum value={toArabicNum(Number(item.key))} />}
      trailing={
        <View style={s.actions}>
          {canStoreFiles() ? (
            <RowIcon
              icon={queued ? 'x' : here ? 'check' : error ? 'repeat' : 'download'}
              label={queued ? `إيقاف تحميل ${item.title}` : here ? `${item.title} متحمّل، اضغط لحذفه من الموبايل` : `تحميل ${item.title}`}
              color={here ? colors.textPrimary : undefined}
              onPress={() => void onSave()}
            />
          ) : null}
          <DoneCheck
            done={done}
            label={`خلّصت الفيديو ${toArabicNum(Number(item.key))}`}
            onPress={() => toggleDone(url)}
          />
        </View>
      }
      onPress={() => router.push(`/seerah/video?id=${Number(item.key) - 1}` as never)}
    />
  )
}

/** «تحميل الكل» over the cover: ✕ while anything is arriving, ✓ once all are on the phone. */
function DownloadAll({ links }: { links: string[] }) {
  const here = useHere(links)
  const saved = useSeerahVideoFiles((st) => st.saved)
  const running = useSeerahVideoFiles((st) => st.queue.length > 0)
  const missing = links.filter((url) => !here.includes(url))

  const start = async () => {
    const ok = await askDownload({
      what: missing.length === 1 ? 'الفيديو اللي ناقص' : `فيديوهات السيرة اللي ناقصة (${toArabicNum(missing.length)})`,
      url: missing.length === 1 ? missing[0] : undefined,
      note: 'الفيديوهات حجمها كبير، فالأفضل تكون على واي فاي.',
    })
    if (ok) downloadSeerahVideos(missing)
  }
  const showSaved = () => {
    const bytes = here.reduce((sum, url) => sum + (saved[url]?.size ?? 0), 0)
    showAlert('كله متحمّل على الموبايل', `شغّال من غير نت، وواخد ${formatBytes(bytes)}.`, [
      { text: 'تمام', style: 'cancel' },
      { text: 'حذف من الموبايل', style: 'destructive', onPress: deleteAllSeerahVideos },
    ])
  }

  if (running) return <HeaderAction icon="x" label="إيقاف التحميل" onPress={stopAllSeerahVideos} />
  if (!missing.length) return <HeaderAction icon="check" active label="كله متحمّل" onPress={showSaved} />
  return <HeaderAction icon="download" label="تحميل الكل" onPress={() => void start()} />
}

const s = StyleSheet.create({
  head: { paddingTop: 12 },
  actions: { flexDirection: 'row', alignItems: 'center' },
})
