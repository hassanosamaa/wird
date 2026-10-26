import React, { useMemo } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { usePlayer } from '@/contexts/PlayerContext'
import { useDownloads } from '@/store/downloads'
import { formatBytes } from '@/services/offlineAudio'
import { Crescent, Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { GlassCard } from '@/components/GlassCard'
import {
  Screen, ScreenHeader, SurfaceCard, EmptyState,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function formatDuration(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return toArabicNum(`${m}:${String(s).padStart(2, '0')}`)
}

/**
 * Detail view for a single track. The slug is resolved against live state —
 * the playing item, the queue, then the offline library — so it works for
 * recitations fetched from the API, not just a fixed catalogue.
 */
export default function AudioDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const player = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()
  const downloads = useDownloads((s) => s.items)

  const item: AudioItem | null = useMemo(() => {
    if (player.current?.slug === slug) return player.current

    const fromQueue = player.queue.find((a) => a.slug === slug)
    if (fromQueue) return fromQueue

    const saved = downloads.find((d) => d.id === slug)
    if (saved) {
      return {
        slug: saved.id,
        title: saved.title,
        sheikh: saved.reciterName ?? '',
        category: 'quran',
        parentId: '',
        order: saved.surahId ?? 0,
        duration: '--:--',
        size: String(saved.size),
        description: '',
        published: true,
        version: 1,
        url: saved.localUri,
      }
    }
    return null
  }, [slug, player.current, player.queue, downloads])

  if (!item) {
    return (
      <Screen>
        <ScreenHeader title="تفاصيل المقطع" />
        <EmptyState
          icon="search"
          title="لم يُعثر على هذا المقطع"
          hint="شغّل المقطع من قائمته لعرض تفاصيله."
        />
      </Screen>
    )
  }

  const isCurrent = player.current?.slug === slug
  const isPlaying = isCurrent && player.playing
  const savedEntry = downloads.find((d) => d.id === item.slug)
  const isDownloaded = Boolean(savedEntry)
  const dlProgress = player.downloading.get(item.slug)
  const isDownloading = dlProgress !== undefined

  const queueIndex = player.queue.findIndex((a) => a.slug === slug)

  const meta: [string, string][] = [
    ['المُلقي', item.sheikh || '—'],
    ['المدة', isCurrent && player.duration ? formatDuration(player.duration) : item.duration],
    ['الحالة', isDownloaded ? 'محفوظ على الجهاز' : 'بث عبر الإنترنت'],
    ['الحجم', savedEntry ? formatBytes(savedEntry.size) : '—'],
    [
      'الترتيب',
      queueIndex >= 0
        ? `${toArabicNum(queueIndex + 1)} من ${toArabicNum(player.queue.length)}`
        : '—',
    ],
    ['السورة', item.order ? toArabicNum(item.order) : '—'],
  ]

  return (
    <Screen>
      <ScreenHeader title={item.title} subtitle={item.sheikh} />

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <GlassCard padding={20} style={s.hero}>
          <View
            style={[
              s.coverArt,
              {
                borderRadius: radius.xl,
                backgroundColor: alpha(colors.secondary, 0.1),
                borderColor: alpha(colors.secondary, 0.3),
              },
            ]}
          >
            <Crescent size={72} color={colors.secondary} />
          </View>

          <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.title }]}>
            {item.title}
          </Text>
          <Text style={[s.sheikh, { color: colors.textSecondary }]}>{item.sheikh}</Text>

          {/* Progress, when this is the playing track */}
          {isCurrent && player.duration > 0 ? (
            <View style={s.progressWrap}>
              <View style={[s.progressTrack, { backgroundColor: alpha(colors.primary, 0.16) }]}>
                <View
                  style={[
                    s.progressFill,
                    { backgroundColor: colors.primary, width: `${player.progress * 100}%` },
                  ]}
                />
              </View>
              <View style={s.progressRow}>
                <Text style={[s.progressTime, { color: colors.textSecondary }]}>
                  {formatDuration(player.duration)}
                </Text>
                <View style={s.flex} />
                <Text style={[s.progressTime, { color: colors.textSecondary }]}>
                  {formatDuration(player.currentTime)}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={s.actions}>
            <PressableScale
              onPress={() => (isCurrent ? player.toggle() : player.play(item, player.queue))}
              haptic="Medium"
              scaleTo={0.95}
              style={s.flex}
            >
              <View
                style={[
                  s.primaryBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.lg, ...shadows.primary },
                ]}
              >
                <Icon
                  name={isPlaying ? 'pause' : 'play'}
                  size={19}
                  color={colors.textOnPrimary}
                />
                <Text style={[s.primaryTxt, { color: colors.textOnPrimary }]}>
                  {isPlaying ? 'إيقاف' : 'استماع'}
                </Text>
              </View>
            </PressableScale>

            <PressableScale
              onPress={() =>
                isDownloaded ? player.removeDownload(item.slug) : player.download(item)
              }
              disabled={isDownloading}
              haptic="Light"
              scaleTo={0.95}
            >
              <View
                style={[
                  s.ghostBtn,
                  {
                    borderRadius: radius.lg,
                    borderColor: isDownloaded ? alpha(colors.success, 0.45) : colors.border,
                    backgroundColor: isDownloaded ? alpha(colors.success, 0.1) : colors.surface,
                  },
                ]}
              >
                {isDownloading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Icon
                    name={isDownloaded ? 'trash' : 'download'}
                    size={18}
                    color={isDownloaded ? colors.success : colors.textPrimary}
                  />
                )}
                <Text
                  style={[
                    s.ghostTxt,
                    { color: isDownloaded ? colors.success : colors.textPrimary },
                  ]}
                >
                  {isDownloaded
                    ? 'حذف'
                    : isDownloading
                      ? (dlProgress >= 0 ? toArabicNum(Math.round(dlProgress * 100)) + '٪' : 'جارٍ…')
                      : 'تحميل'}
                </Text>
              </View>
            </PressableScale>
          </View>
        </GlassCard>

        <View style={s.metaGrid}>
          {meta.map(([k, v]) => (
            <View key={k} style={s.metaCell}>
              <SurfaceCard padding={12} flat>
                <Text style={[s.metaKey, { color: colors.textSecondary }]}>{k}</Text>
                <Text style={[s.metaVal, { color: colors.textPrimary }]} numberOfLines={1}>
                  {v}
                </Text>
              </SurfaceCard>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  content: { paddingBottom: 150 },
  hero: { marginTop: 0, alignItems: 'center' },
  flex: { flex: 1 },
  coverArt: {
    width: 132,
    height: 132,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontWeight: '700', textAlign: 'center' },
  sheikh: { fontSize: 13, marginTop: 4 },

  progressWrap: { alignSelf: 'stretch', marginTop: 18 },
  progressTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  progressRow: { flexDirection: 'row', marginTop: 6 },
  progressTime: { fontSize: 11 },

  actions: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  primaryTxt: { fontWeight: '700', fontSize: 15 },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  ghostTxt: { fontSize: 14, fontWeight: '600' },

  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 8,
  },
  metaCell: { width: '48%', flexGrow: 1 },
  metaKey: { fontSize: 11, textAlign: 'right' },
  metaVal: { fontSize: 13, fontWeight: '600', textAlign: 'right', marginTop: 2 },
})
