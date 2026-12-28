import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { AudioItem } from '@/data'
import { usePlayer } from '@/contexts/PlayerContext'
import { useSeerahPlay } from '@/hooks/useSeerahPlay'
import { clock } from '@/prophetStories'
import { SEERAH_AUDIO, SEERAH_AUDIO_READER, SEERAH_AUDIO_TITLE, seerahAudioBytes } from '@/seerahAudio'
import { showAlert } from '@/components/AppAlert'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SeriesHeroActions, useSeriesNote, type AudioSeries } from '@/components/SeriesActions'
import { Stagger } from '@/components/ui'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import { useTokens } from '@/theme/ThemeProvider'

const SEERAH_COVER = require('../../assets/seerah.jpg')
const SERIES: AudioSeries = { id: 'seerah', items: SEERAH_AUDIO, bytesOf: seerahAudioBytes }

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The seerah to listen to: the episodes in order, the one left midway carrying on from its place. */
export default function SeerahAudioScreen() {
  const { play, isCurrent, isPlaying, leftAt } = useSeerahPlay()
  const note = useSeriesNote(SERIES, SEERAH_AUDIO_READER)

  return (
    <CoverListPage
      cover={SEERAH_COVER}
      gilt="rows"
      title={SEERAH_AUDIO_TITLE}
      meta={`${toArabicNum(SEERAH_AUDIO.length)} حلقة`}
      note={note}
      right={<SeriesHeroActions series={SERIES} />}
      data={SEERAH_AUDIO}
      keyExtractor={(it) => it.slug}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const playing = isPlaying(item)
        const left = leftAt(item)
        return (
          <Stagger index={Math.min(index, 8)}>
            <GlassRow
              title={item.title}
              subtitle={left != null ? `وقفت عند ${clock(left)} من ${item.duration}` : item.duration}
              active={isCurrent(item)}
              leading={<GlassNum value={toArabicNum(item.order)} />}
              trailing={
                <View style={s.actions}>
                  <SaveButton item={item} />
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

function RowIcon({ icon, text, label, onPress }: {
  icon: React.ComponentProps<typeof Icon>['name']
  /** Said in the icon's place: how far a download is. */
  text?: string
  label: string
  onPress: () => void
}) {
  const { colors, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} accessibilityLabel={label}>
      <View style={s.button}>
        {text
          ? <Text style={{ color: colors.textSecondary, fontSize: typography.caption }} numberOfLines={1}>{text}</Text>
          : <Icon name={icon} size={21} color={colors.textSecondary} />}
      </View>
    </PressableScale>
  )
}

/** Saves one episode to the phone: how far it is while it arrives (a tap stops it), and ✓ once there. */
function SaveButton({ item }: { item: AudioItem }) {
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
        : saved ? `حذف ${item.title} من الموبايل` : `تحميل ${item.title}، ${formatBytes(seerahAudioBytes(item.slug))}`}
      onPress={onPress}
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
