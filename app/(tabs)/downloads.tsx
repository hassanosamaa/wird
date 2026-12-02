import React, { useMemo } from 'react'
import { StyleSheet } from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { useDownloads, type DownloadedItem } from '@/store/downloads'
import { usePlayer } from '@/contexts/PlayerContext'
import { clearAll } from '@/services/offlineAudio'
import { Screen, ScreenHeader, EmptyState, Stagger } from '@/components/ui'
import { PlaylistControls, PlaylistPage, TrackRow } from '@/components/Playlist'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { PACK_TOTAL, usePack } from '@/services/tajweedAudio'

const DOWNLOAD_COVER = require('../../assets/bgSounds/DownloadBg.jpg')

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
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
  const items = useDownloads((s) => s.items)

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
          onPress: () => {
            clearAll()
            items.forEach((d) => player.removeDownload(d.id))
          },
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

  const renderItem = ({ item, index }: { item: DownloadedItem; index: number }) => {
    const active = player.current?.slug === item.id
    return (
      <Stagger index={index}>
        <TrackRow
          cover={DOWNLOAD_COVER}
          title={item.title}
          subtitle={item.reciterName || undefined}
          active={active}
          playing={active && player.playing}
          onPress={() => (active ? player.toggle() : player.play(toAudioItem(item), queue))}
          end={{ icon: 'x', label: 'حذف', soft: true, onPress: () => confirmRemove(item) }}
        />
      </Stagger>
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
        <View style={s.packAlone}><TajweedPackRow /></View>
      </Screen>
    )
  }

  return (
    <Screen pattern={false} safeTop={false}>
      <PlaylistPage
        cover={DOWNLOAD_COVER}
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
          >
            <TajweedPackRow />
          </PlaylistControls>
        }
        renderItem={renderItem}
      />
    </Screen>
  )
}

/**
 * The tajweed lessons' sound, as its own item: kept apart from the
 * recitations above, and from the mushaf's voices, so it is deleted (or
 * fetched) on its own.
 */
function TajweedPackRow() {
  const router = useRouter()
  const { colors, radius } = useTokens()
  const pack = usePack()
  if (pack.saved === 0 && pack.progress == null) return null
  const busy = pack.progress != null
  const remove = () =>
    showAlert('حذف صوت دروس التجويد', 'الدروس مش هتشتغل لحد ما تحمّله تاني. تحذفه؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: pack.remove },
    ])
  return (
    <PressableScale onPress={() => router.push('/tajweed' as never)} haptic="Light" scaleTo={0.98}>
      <View style={[s.pack, { borderColor: colors.borderStrong, backgroundColor: colors.surface, borderRadius: radius.lg }]}>
        <Icon name="school" size={20} color={colors.primary} />
        <View style={s.flex}>
          <Text style={[s.packTitle, { color: colors.textPrimary }]}>دروس التجويد · الحصري</Text>
          <Text style={[s.packMeta, { color: colors.textSecondary }]}>
            {busy
              ? `بيحمّل ${toArabicNum(pack.progress ?? 0)} من ${toArabicNum(PACK_TOTAL)} آية`
              : `${toArabicNum(pack.saved)} من ${toArabicNum(PACK_TOTAL)} آية على الجهاز`}
          </Text>
        </View>
        {!busy ? (
          <PressableScale onPress={remove} haptic="Light" scaleTo={0.9} accessibilityLabel="حذف صوت دروس التجويد">
            <View style={[s.packDel, { borderColor: colors.borderControl, borderRadius: radius.full }]}>
              <Icon name="trash" size={15} color={colors.error} />
            </View>
          </PressableScale>
        ) : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  packAlone: { paddingHorizontal: 16 },
  pack: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, padding: 12, marginTop: 12 },
  packTitle: { fontSize: 14, fontWeight: '700', textAlign: 'start' },
  packMeta: { fontSize: 12, textAlign: 'start', marginTop: 2 },
  packDel: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
})
