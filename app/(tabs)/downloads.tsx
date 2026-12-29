import React, { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { showAlert } from '@/components/AppAlert'
import { useDownloads, type DownloadedItem } from '@/store/downloads'
import { isNawawiSlug } from '@/nawawiAudio'
import { isProphetSlug } from '@/prophetStories'
import { isHabibSlug } from '@/habibAudio'
import { isSeerahAudioSlug } from '@/seerahAudio'
import { usePlayer } from '@/contexts/PlayerContext'
import { Screen, ScreenHeader, EmptyState, Stagger } from '@/components/ui'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistControls, PlaylistPage, TrackRow } from '@/components/Playlist'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'

const DOWNLOAD_COVER = require('../../assets/bgSounds/DownloadBg.jpg')

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** A row as it is, for when the tab is hidden and no animation would run. */
function PlainRow({ children }: { index?: number; children: React.ReactNode }) {
  return <View>{children}</View>
}

/** Rebuild a playable item from a stored download. */
function toAudioItem(d: DownloadedItem): AudioItem {
  return {
    slug: d.id,
    title: d.title,
    sheikh: d.reciterName ?? '',
    category: 'quran',
    parentId: '',
    order: d.surahId ?? 0,
    duration: '--:--',
    size: String(Math.round(d.size / (1024 * 1024))),
    description: '',
    published: true,
    version: 1,
    url: d.localUri,
  }
}

export default function DownloadsScreen() {
  const player = usePlayer()
  const { colors } = useTokens()
  // The Nawawi recordings, the prophets' stories, the seerah's and «الحبيب» are saved here too but
  // kept on their own pages.
  const all = useDownloads((s) => s.items)
  const items = useMemo(() => all.filter((d) => !isNawawiSlug(d.id) && !isProphetSlug(d.id) && !isSeerahAudioSlug(d.id) && !isHabibSlug(d.id)), [all])

  const queue = useMemo(() => items.map(toAudioItem), [items])

  const confirmClearAll = () => {
    showAlert(
      'حذف كل التحميلات',
      'سيتم حذف ' + toArabicNum(items.length) + ' مقطع من الجهاز. لا يمكن التراجع.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف الكل',
          style: 'destructive',
          // Each listed file only: the series saved in the same folder but
          // not shown here stay on the phone.
          onPress: () => items.forEach((d) => player.removeDownload(d.id)),
        },
      ],
    )
  }

  const confirmRemove = (d: DownloadedItem) => {
    showAlert('حذف المقطع', 'حذف «' + d.title + '» من الجهاز؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => player.removeDownload(d.id),
      },
    ])
  }

  const listPlaying = !!player.current && queue.some((q) => q.slug === player.current?.slug)

  /** The big button: carry on with what is loaded from here, or start the list. */
  const playAll = () => {
    if (listPlaying) { player.toggle(); return }
    if (queue.length === 0) return
    const first = player.shuffle ? queue[Math.floor(Math.random() * queue.length)] : queue[0]
    player.play(first, queue)
  }

  /*
   * A row that arrives while this tab is out of sight — an adhkar recitation
   * saved from its own page, say — must not be given the fade-in: the
   * entering animation does not run on a hidden screen, and the row is left
   * at nothing, saved but invisible. So rows animate only while the tab is
   * on screen; coming back to it swaps the wrapper and plays the fade then.
   */
  const focused = useIsFocused()
  const Row = focused ? Stagger : PlainRow

  const renderItem = ({ item, index }: { item: DownloadedItem; index: number }) => {
    const active = player.current?.slug === item.id
    return (
      <Row index={index}>
        <TrackRow
          cover={DOWNLOAD_COVER}
          title={item.title}
          subtitle={item.reciterName || undefined}
          active={active}
          playing={active && player.playing}
          onPress={() => (active ? player.toggle() : player.play(toAudioItem(item), queue))}
          end={{ icon: 'x', label: 'حذف', soft: true, onPress: () => confirmRemove(item) }}
        />
      </Row>
    )
  }

  if (items.length === 0) {
    return (
      <Screen>
        <ScreenHeader title="التحميلات" subtitle="تعمل بدون إنترنت" onBack={false} />
        <EmptyState
          icon="download"
          title="لا توجد مقاطع محمَّلة بعد"
          hint="اضغط على أيقونة التحميل بجانب أي تلاوة لحفظها على جهازك والاستماع إليها بدون إنترنت."
        />
      </Screen>
    )
  }

  return (
    <FogScreen cover={DOWNLOAD_COVER}>
      <PlaylistPage
        cover={DOWNLOAD_COVER}
        fog
        fadeTail={72}
        title="التحميلات"
        meta={`${toArabicNum(items.length)} مقطع · تعمل بدون إنترنت`}
        data={items}
        keyExtractor={(d) => d.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <PlaylistControls
            playing={listPlaying && player.playing}
            onPlay={playAll}
            actions={[
              { icon: 'shuffle', label: 'ترتيب عشوائي', on: player.shuffle, onPress: () => player.setShuffle(!player.shuffle) },
              { icon: 'trash', label: 'حذف الكل', tint: colors.error, onPress: confirmClearAll },
            ]}
          />
        }
        renderItem={renderItem}
      />
    </FogScreen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
})
