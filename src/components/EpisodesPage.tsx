import React, { useState } from 'react'
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import type { AudioItem } from '@/data'
import { usePlayer } from '@/contexts/PlayerContext'
import { useResumeAt } from '@/hooks/useResumeAt'
import type { useSeriesPlay } from '@/hooks/useSeriesPlay'
import { clock } from '@/prophetStories'
import { showAlert } from '@/components/AppAlert'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SeriesHeroActions, useSeriesNote, type AudioSeries } from '@/components/SeriesActions'
import { Stagger } from '@/components/ui'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * A series to listen to: its episodes in order. It opens on the last one
 * heard, which shows how far it was heard and carries on from there.
 */
export function EpisodesPage({ series, playing: { play, at, reached, isPlaying }, cover, title, reader, count }: {
  series: AudioSeries
  /** The series' own hook, as called by its page. */
  playing: ReturnType<typeof useSeriesPlay>
  cover: ImageSourcePropType
  title: string
  reader: string
  /** How many there are, in words: «٣٠ حلقة». */
  count: string
}) {
  // Where it was on opening, and only then: an episode started here is already in view.
  const [start] = useState(() => (at ? series.items.indexOf(at) : null))
  const { listRef, onScrollToIndexFailed } = useResumeAt<AudioItem>(start, true)
  const note = useSeriesNote(series, reader)

  return (
    <CoverListPage
      cover={cover}
      gilt="rows"
      title={title}
      meta={count}
      note={note}
      right={<SeriesHeroActions series={series} />}
      data={series.items}
      listRef={listRef}
      onScrollToIndexFailed={onScrollToIndexFailed}
      keyExtractor={(it) => it.slug}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const playing = isPlaying(item)
        const here = at?.slug === item.slug ? reached : null
        const where = !here ? null
          : here.done ? `سمعتها للآخر · ${item.duration}`
            : here.seconds >= 1 ? `${playing ? 'وصلت' : 'وقفت عند'} ${clock(here.seconds)} من ${item.duration}` : null
        return (
          <Stagger index={Math.min(index, 8)}>
            <GlassRow
              title={item.title}
              subtitle={where ?? item.duration}
              active={here != null}
              progress={where ? here?.share : undefined}
              leading={<GlassNum value={toArabicNum(item.order)} />}
              trailing={
                <View style={s.actions}>
                  <SaveButton item={item} bytes={series.bytesOf(item.slug)} />
                  <RowIcon
                    icon={playing ? 'pause' : 'play'}
                    label={`${playing ? 'إيقاف' : 'تشغيل'} ${item.title}`}
                    onPress={() => play(item)}
                  />
                </View>
              }
              onPress={() => play(item)}
            />
          </Stagger>
        )
      }}
    />
  )
}

function RowIcon({ icon, text, label, color, onPress }: {
  icon: React.ComponentProps<typeof Icon>['name']
  /** Said in the icon's place: how far a download is. */
  text?: string
  label: string
  /** The quiet text colour unless given. */
  color?: string
  onPress: () => void
}) {
  const { colors, typography } = useTokens()
  const ink = color ?? colors.textSecondary
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} accessibilityLabel={label}>
      <View style={s.button}>
        {text
          ? <Text style={{ color: ink, fontSize: typography.caption }} numberOfLines={1}>{text}</Text>
          : <Icon name={icon} size={21} color={ink} />}
      </View>
    </PressableScale>
  )
}

/** Saves one episode to the phone: how far it is while it arrives (a tap stops it), and ✓ once there. */
export function SaveButton({ item, bytes, color }: { item: AudioItem; bytes: number; color?: string }) {
  const player = usePlayer()
  if (!canStoreFiles()) return null
  const progress = player.downloading.get(item.slug)
  const saved = player.downloaded.has(item.slug)

  const onPress = () => {
    if (progress != null) return player.cancelDownload(item.slug)
    if (!saved) { void player.download(item); return }
    showAlert('حذف الحلقة من الموبايل؟', `«${item.title}» هتفضل متاحة تسمعها بالنت، وتقدر تحمّلها تاني في أي وقت.`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => player.removeDownload(item.slug) },
    ])
  }

  return (
    <RowIcon
      icon={progress != null ? 'x' : saved ? 'check' : 'download'}
      // -1 is a size the server has not said: a stop sign, with no number to give.
      text={progress != null && progress >= 0 ? `${toArabicNum(Math.floor(progress * 100))}٪` : undefined}
      label={progress != null
        ? `إيقاف تحميل ${item.title}`
        : saved ? `حذف ${item.title} من الموبايل` : `تحميل ${item.title}، ${formatBytes(bytes)}`}
      color={color}
      onPress={onPress}
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
