import React from 'react'
import { confirmRemoveDownload } from '@/components/AppAlert'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { DownloadRing } from '@/components/DownloadRing'
import { PressableScale } from '@/components/PressableScale'
import { SurfaceCard } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'
import { rememberAudio } from '@/audioRegistry'

export function AudioRow({ item, queue }: { item: AudioItem; queue: AudioItem[] }) {
  const player = usePlayer()
  const router = useRouter()
  const { colors, radius, shadows, typography } = useTokens()

  const isCurrent = player.current?.slug === item.slug
  const isPlaying = isCurrent && player.playing
  const isDownloaded = player.downloaded.has(item.slug)
  const isLive = item.duration === 'مباشر'

  const progress = player.downloading.get(item.slug)
  const isDownloading = progress !== undefined
  // -1 means the server withheld Content-Length, so there is no percentage.
  const progressPct =
    progress !== undefined && progress >= 0 ? Math.round(progress * 100) : null

  return (
    <SurfaceCard active={isCurrent} padding={12}>
      <View style={s.row}>
        {/* Play / pause */}
        <PressableScale
          onPress={() => (isCurrent ? player.toggle() : player.play(item, queue))}
          haptic="Medium"
          scaleTo={0.9}
        >
          <View
            style={[
              s.playBtn,
              {
                borderRadius: radius.full,
                backgroundColor: isPlaying ? colors.primary : alpha(colors.primary, 0.14),
                borderColor: isPlaying ? colors.primary : alpha(colors.primary, 0.3),
              },
              isPlaying ? shadows.primary : null,
            ]}
          >
            <Icon
              name={isPlaying ? 'pause' : 'play'}
              size={20}
              color={isPlaying ? colors.textOnPrimary : colors.primary}
            />
          </View>
        </PressableScale>

        {/* Title block */}
        <PressableScale
          onPress={() => { rememberAudio(item, queue); router.push(`/audio/${item.slug}` as any) }}
          haptic="Light"
          scaleTo={0.99}
          style={s.info}
        >
          <View>
            {isLive ? (
              <View
                style={[
                  s.liveBadge,
                  { backgroundColor: alpha(colors.error, 0.14), borderRadius: radius.sm },
                ]}
              >
                <View style={[s.liveDot, { backgroundColor: colors.error }]} />
                <Text style={[s.liveText, { color: colors.error }]}>مباشر</Text>
              </View>
            ) : null}
            <Text
              style={[s.title, { color: colors.textPrimary, fontSize: typography.body }]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text style={[s.sub, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.sheikh} · {item.duration}
            </Text>
          </View>
        </PressableScale>

        {/* Download state */}
        {isDownloaded ? (
          <PressableScale
            onPress={() => confirmRemoveDownload(item.title, () => player.removeDownload(item.slug))}
            haptic="Light"
            scaleTo={0.85}
            accessibilityLabel="حذف التحميل"
          >
            <View style={[s.dlDone, { backgroundColor: alpha(colors.success, 0.15) }]}>
              <Icon name="check" size={14} color={colors.success} />
            </View>
          </PressableScale>
        ) : isDownloading ? (
          <View style={s.dlProgress}>
            <DownloadRing progress={progress ?? -1} size={28} onCancel={() => player.cancelDownload(item.slug)} />
            {progressPct !== null ? (
              <Text style={[s.dlPct, { color: colors.textSecondary }]}>
                {progressPct}٪
              </Text>
            ) : null}
          </View>
        ) : !isLive ? (
          <PressableScale
            onPress={() => player.download(item)}
            haptic="Light"
            scaleTo={0.85}
          >
            <Icon name="download" size={20} color={colors.iconInactive} />
          </PressableScale>
        ) : null}
      </View>
    </SurfaceCard>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1 },
  title: { fontWeight: '600', textAlign: 'start' },
  sub: { fontSize: 12, marginTop: 2, textAlign: 'start' },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 4,
  },
  liveDot: { width: 5, height: 5, borderRadius: 2.5 },
  liveText: { fontSize: 10, fontWeight: '700' },
  dlProgress: { alignItems: 'center', gap: 2, minWidth: 34 },
  dlPct: { fontSize: 9, fontWeight: '600' },
  dlDone: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
