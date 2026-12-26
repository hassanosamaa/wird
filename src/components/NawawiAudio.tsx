import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { usePlayer } from '@/contexts/PlayerContext'
import { showAlert } from '@/components/AppAlert'
import { Icon } from '@/components/Icons'
import { HeaderAction } from '@/components/ui/ScreenHeader'
import { PressableScale } from '@/components/PressableScale'
import { NAWAWI_AUDIO, nawawiAudioOf, nawawiBytes } from '@/nawawiAudio'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import { useNawawiDownload } from '@/store/nawawiDownload'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const TOTAL = NAWAWI_AUDIO.length
const TOTAL_BYTES = NAWAWI_AUDIO.reduce((sum, it) => sum + nawawiBytes(it.slug), 0)
const LAST = NAWAWI_AUDIO[TOTAL - 1].order

/**
 * The recordings as one thing, as icons on the cover beside back: play them
 * through, and take them all onto the phone (✕ while that runs, a bin once
 * all are there). What the download is doing is `useNawawiNote`'s line.
 */
export function NawawiHeroActions() {
  const player = usePlayer()
  const running = useNawawiDownload((s) => s.running)
  const start = useNawawiDownload((s) => s.start)
  const stop = useNawawiDownload((s) => s.stop)
  const saved = NAWAWI_AUDIO.filter((it) => player.downloaded.has(it.slug))
  const savedBytes = saved.reduce((sum, it) => sum + nawawiBytes(it.slug), 0)
  const all = saved.length === TOTAL

  const isCurrent = player.current?.parentId === 'nawawi'
  const isPlaying = isCurrent && player.playing

  const confirmDownload = () => {
    showAlert(
      'تحميل شرح الأحاديث كله؟',
      `هياخد ${formatBytes(TOTAL_BYTES - savedBytes)} من مساحة الموبايل، والأفضل تكون على واي فاي. لو وقف في النص، دوس تاني وهيكمّل على اللي نزل.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تحميل', onPress: () => { void start(player.download) } },
      ],
    )
  }

  const confirmRemove = () => {
    showAlert(
      'حذف الصوت من الموبايل؟',
      'هتحتاج نت عشان تسمع الشرح تاني. تقدر تحمّله في أي وقت.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف', style: 'destructive',
          onPress: () => NAWAWI_AUDIO.forEach((it) => player.removeDownload(it.slug)),
        },
      ],
    )
  }

  return (
    <View style={s.heroActions}>
      <HeaderAction
        icon={isPlaying ? 'pause' : 'play'}
        active={isCurrent}
        onPress={() => (isCurrent ? player.toggle() : player.play(NAWAWI_AUDIO[0], NAWAWI_AUDIO))}
      />
      {!canStoreFiles() ? null : running ? (
        <HeaderAction icon="x" onPress={() => stop(player.cancelDownload)} />
      ) : all ? (
        <HeaderAction icon="trash" onPress={confirmRemove} />
      ) : (
        <HeaderAction icon="download" onPress={confirmDownload} />
      )}
    </View>
  )
}

/** The cover's small line on the recordings: the download as it goes, or what is saved. */
export function useNawawiNote(): string {
  const player = usePlayer()
  const running = useNawawiDownload((s) => s.running)
  const saved = NAWAWI_AUDIO.filter((it) => player.downloaded.has(it.slug))
  const savedBytes = saved.reduce((sum, it) => sum + nawawiBytes(it.slug), 0)
  const arriving = NAWAWI_AUDIO.reduce(
    (sum, it) => sum + Math.max(0, player.downloading.get(it.slug) ?? 0) * nawawiBytes(it.slug), 0)
  const percent = Math.min(100, Math.floor(((savedBytes + arriving) / TOTAL_BYTES) * 100))
  if (running) return `الشرح بالصوت: بيحمّل ${toArabicNum(Math.min(saved.length + 1, TOTAL))} من ${toArabicNum(TOTAL)} · ${toArabicNum(percent)}٪`
  if (saved.length === TOTAL) return 'الشرح بالصوت على الموبايل · شغّال من غير نت'
  if (saved.length > 0) return `الشرح بالصوت: متحمّل ${toArabicNum(saved.length)} من ${toArabicNum(TOTAL)}`
  return `بصوت شريف علي · من ١ إلى ${toArabicNum(LAST)}`
}

/** A list row's own play button; nothing for a hadith with no recording. */
export function NawawiPlayButton({ hadith }: { hadith: number }) {
  const player = usePlayer()
  const { colors, radius } = useTokens()
  const parts = nawawiAudioOf(hadith)
  if (parts.length === 0) return null

  const isCurrent = parts.some((it) => it.slug === player.current?.slug)
  const isPlaying = isCurrent && player.playing
  return (
    <PressableScale
      onPress={() => (isCurrent ? player.toggle() : player.play(parts[0], NAWAWI_AUDIO))}
      haptic="Medium"
      scaleTo={0.9}
      accessibilityLabel={`${isPlaying ? 'إيقاف' : 'تشغيل'} شرح الحديث ${toArabicNum(hadith)}`}
    >
      <View
        style={[
          s.round,
          {
            borderRadius: radius.full,
            borderColor: isCurrent ? colors.primary : colors.borderControl,
            backgroundColor: isCurrent ? alpha(colors.primary, 0.14) : 'transparent',
          },
        ]}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={17} color={colors.primary} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  round: { width: 40, height: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  heroActions: { flexDirection: 'row', gap: 8 },
})
