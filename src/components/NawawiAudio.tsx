import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { usePlayer } from '@/contexts/PlayerContext'
import { showAlert } from '@/components/AppAlert'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SurfaceCard } from '@/components/ui'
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
 * The recordings as one thing: play them through, or take them all onto the
 * phone to hear with no connection.
 */
export function NawawiAudioCard() {
  const player = usePlayer()
  const { colors, radius, spacing, typography } = useTokens()
  const running = useNawawiDownload((s) => s.running)
  const start = useNawawiDownload((s) => s.start)
  const stop = useNawawiDownload((s) => s.stop)

  const saved = NAWAWI_AUDIO.filter((it) => player.downloaded.has(it.slug))
  const savedBytes = saved.reduce((sum, it) => sum + nawawiBytes(it.slug), 0)
  const arriving = NAWAWI_AUDIO.reduce(
    (sum, it) => sum + Math.max(0, player.downloading.get(it.slug) ?? 0) * nawawiBytes(it.slug), 0)
  const all = saved.length === TOTAL
  const percent = Math.min(100, Math.floor(((savedBytes + arriving) / TOTAL_BYTES) * 100))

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

  const status = running
    ? `بيحمّل ${toArabicNum(Math.min(saved.length + 1, TOTAL))} من ${toArabicNum(TOTAL)} · ${toArabicNum(percent)}٪`
    : all
      ? `كله على الموبايل وشغّال من غير نت · ${formatBytes(TOTAL_BYTES)}`
      : saved.length > 0
        ? `متحمّل ${toArabicNum(saved.length)} من ${toArabicNum(TOTAL)}`
        : `شريف علي · الأحاديث من ١ إلى ${toArabicNum(LAST)}`

  return (
    <SurfaceCard glass padding={spacing.md} style={{ marginVertical: spacing.sm + spacing.xs }}>
      <Text style={[s.text, s.bold, { color: colors.textPrimary, fontSize: typography.body }]}>
        شرح الأحاديث بالصوت
      </Text>
      <Text style={[s.text, { color: colors.textSecondary, fontSize: typography.caption, marginTop: spacing.xs }]}>
        {status}
      </Text>

      {running ? (
        <View style={[s.track, { backgroundColor: colors.separator, borderRadius: radius.full, marginTop: spacing.sm }]}>
          <View style={[s.fill, { width: `${percent}%`, backgroundColor: colors.primary, borderRadius: radius.full }]} />
        </View>
      ) : null}

      <View style={[s.actions, { gap: spacing.sm, marginTop: spacing.md }]}>
        <CardButton
          icon={isPlaying ? 'pause' : 'play'}
          label={isPlaying ? 'إيقاف مؤقت' : isCurrent ? 'كمّل' : 'شغّل الكل'}
          onPress={() => (isCurrent ? player.toggle() : player.play(NAWAWI_AUDIO[0], NAWAWI_AUDIO))}
        />
        {!canStoreFiles() ? null : running ? (
          <CardButton icon="x" label="إيقاف التحميل" onPress={() => stop(player.cancelDownload)} />
        ) : all ? (
          <CardButton icon="trash" label="حذف التحميل" onPress={confirmRemove} />
        ) : (
          <CardButton icon="download" label={saved.length > 0 ? 'كمّل التحميل' : 'حمّل الكل'} onPress={confirmDownload} />
        )}
      </View>
    </SurfaceCard>
  )
}

/** Outlined, not filled: the page's one gold fill is today's hadith. */
function CardButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97} style={s.flex} accessibilityLabel={label}>
      <View style={[s.button, { borderColor: colors.borderControl, borderRadius: radius.md, gap: spacing.sm }]}>
        <Icon name={icon} size={16} color={colors.primary} />
        <Text style={[s.bold, { color: colors.textPrimary, fontSize: typography.caption }]}>{label}</Text>
      </View>
    </PressableScale>
  )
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
        <Icon name={isPlaying ? 'pause' : 'play'} size={18} color={colors.primary} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // Swapped by forceRTL, as everywhere: this lands on the right.
  text: { textAlign: 'left', writingDirection: 'rtl' },
  bold: { fontWeight: '700' },
  track: { height: 5, overflow: 'hidden' },
  fill: { height: '100%' },
  actions: { flexDirection: 'row' },
  button: { minHeight: 44, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
