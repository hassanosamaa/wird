import React from 'react'
import { StyleSheet, View } from 'react-native'
import type { AudioItem } from '@/data'
import { usePlayer } from '@/contexts/PlayerContext'
import { showAlert } from '@/components/AppAlert'
import { HeaderAction } from '@/components/ui/ScreenHeader'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import { usePlayAll, useSeriesDownload, type SeriesId } from '@/store/audioSeries'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export interface AudioSeries {
  id: SeriesId
  items: AudioItem[]
  /** The size of one recording's file. */
  bytesOf: (slug: string) => number
}

const sizeOf = (series: AudioSeries, items: AudioItem[]) =>
  items.reduce((sum, it) => sum + series.bytesOf(it.slug), 0)

/**
 * A recorded series as one thing, as icons on its cover beside back:
 * «تشغيل الكل», lit while a lesson's end leads into the next, and «تحميل
 * الكل» — ✕ while it runs, ✓ once all are on the phone.
 */
export function SeriesHeroActions({ series }: { series: AudioSeries }) {
  const player = usePlayer()
  const playAll = usePlayAll((s) => s.on[series.id])
  const togglePlayAll = usePlayAll((s) => s.toggle)
  const running = useSeriesDownload((s) => !!s.running[series.id])
  const start = useSeriesDownload((s) => s.start)
  const stop = useSeriesDownload((s) => s.stop)
  const missing = series.items.filter((it) => !player.downloaded.has(it.slug))

  const confirmDownload = () => {
    showAlert(
      'تحميل الكل؟',
      `هياخد ${formatBytes(sizeOf(series, missing))} من مساحة الموبايل، والأفضل تكون على واي فاي. لو وقف في النص، دوس تاني وهيكمّل على اللي نزل.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تحميل', onPress: () => { void start(series.id, series.items, (it) => player.download(it, { asked: true })) } },
      ],
    )
  }

  // The ✓ says it is done; pressing it is still the way to have the space back.
  const showSaved = () => {
    showAlert(
      'كله متحمّل على الموبايل',
      `شغّال من غير نت، وواخد ${formatBytes(sizeOf(series, series.items))}.`,
      [
        { text: 'تمام', style: 'cancel' },
        {
          text: 'حذف من الموبايل', style: 'destructive',
          onPress: () => series.items.forEach((it) => player.removeDownload(it.slug)),
        },
      ],
    )
  }

  return (
    <View style={s.row}>
      <HeaderAction
        icon={playAll ? 'playAllOn' : 'playAll'}
        active={playAll}
        label={playAll ? 'إيقاف تشغيل الكل' : 'تشغيل الكل'}
        onPress={() => togglePlayAll(series.id)}
      />
      {!canStoreFiles() ? null : running ? (
        <HeaderAction icon="x" label="إيقاف التحميل" onPress={() => stop(series.id, player.cancelDownload)} />
      ) : missing.length === 0 ? (
        <HeaderAction icon="check" active label="كله متحمّل" onPress={showSaved} />
      ) : (
        <HeaderAction icon="download" label="تحميل الكل" onPress={confirmDownload} />
      )}
    </View>
  )
}

/** The cover's small line: the download as it goes, else who reads and what is on. */
export function useSeriesNote(series: AudioSeries, reader: string): string {
  const player = usePlayer()
  const playAll = usePlayAll((s) => s.on[series.id])
  const running = useSeriesDownload((s) => !!s.running[series.id])
  const saved = series.items.filter((it) => player.downloaded.has(it.slug))
  const total = series.items.length

  if (running) {
    const arriving = series.items.reduce(
      (sum, it) => sum + Math.max(0, player.downloading.get(it.slug) ?? 0) * series.bytesOf(it.slug), 0)
    const percent = Math.min(100, Math.floor(((sizeOf(series, saved) + arriving) / sizeOf(series, series.items)) * 100))
    return `بيحمّل ${toArabicNum(Math.min(saved.length + 1, total))} من ${toArabicNum(total)} · ${toArabicNum(percent)}٪`
  }
  return [
    reader,
    playAll ? 'تشغيل الكل شغّال' : null,
    saved.length === total ? 'متحمّل كله' : saved.length > 0 ? `متحمّل ${toArabicNum(saved.length)} من ${toArabicNum(total)}` : null,
  ].filter(Boolean).join(' · ')
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
})
