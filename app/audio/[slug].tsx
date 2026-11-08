import React, { useMemo, useRef } from 'react'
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
/** Enough to read as a waveform, few enough to stay crisp on a phone. */
const WAVE_BARS = 56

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

  /**
   * The bars behind the progress.
   *
   * Drawn from the track's id, not from the audio. Real peaks mean decoding
   * the whole file, which is minutes of work for a recitation and not possible
   * at all over a stream — so this is a shape, the same shape every time for a
   * given recitation. It shows where you are, not what is loud.
   */
  const bars = useMemo(() => {
    let h = 2166136261
    for (let i = 0; i < item.slug.length; i++) {
      h = Math.imul(h ^ item.slug.charCodeAt(i), 16777619) >>> 0
    }
    const next = () => {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0
      return h / 4294967296
    }
    return Array.from({ length: WAVE_BARS }, (_, i) => {
      // A gentle arc under the noise, so it reads as one recitation rather
      // than a flat band of static.
      const arc = 0.55 + 0.45 * Math.sin((i / (WAVE_BARS - 1)) * Math.PI)
      return Math.max(0.16, Math.min(1, (0.3 + 0.7 * next()) * arc))
    })
  }, [item.slug])

  /** Width of the bar, so a touch along it can be read as a fraction. */
  const trackW = useRef(0)
  const seekAt = (x: number) => {
    if (trackW.current <= 0) return
    player.seek(Math.max(0, Math.min(1, x / trackW.current)))
  }

  /**
   * What is left after the clear-out.
   *
   * The rest — how long it runs, how large the file is, where it sits in
   * the queue, which surah number it is, whether it is saved — was a grid
   * of six cells repeating what the title, the progress bar and the save
   * button already say in place.
   */
  const meta: [string, string][] = [
    ['المُلقي', item.sheikh || '—'],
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
              {/*
                The bar is the control, not a readout.
               *
               * It showed the position and offered no way to change it, so a
               * long recitation could only be moved through by waiting. The
               * whole row is the target rather than a thumb: a four-point
               * line is not something to catch hold of with a finger.
               */}
              <View
                style={s.seekArea}
                onLayout={(e) => { trackW.current = e.nativeEvent.layout.width }}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={(e) => seekAt(e.nativeEvent.locationX)}
                onResponderMove={(e) => seekAt(e.nativeEvent.locationX)}
              >
                {bars.map((height, i) => (
                  <View
                    key={i}
                    style={[
                      s.waveBar,
                      {
                        height: `${height * 100}%`,
                        backgroundColor: i / WAVE_BARS <= player.progress
                          ? colors.primary
                          : alpha(colors.textSecondary, 0.3),
                      },
                    ]}
                  />
                ))}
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

          {/* Icons alone: the shapes say it, and the words were taking a whole
              row to repeat them. */}
          <View style={s.actions}>
            <PressableScale
              onPress={() =>
                isDownloaded ? player.removeDownload(item.slug) : player.download(item)
              }
              disabled={isDownloading}
              haptic="Light"
              scaleTo={0.9}
            >
              <View
                style={[
                  s.roundBtn,
                  {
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
              </View>
            </PressableScale>

            <PressableScale
              onPress={() => (isCurrent ? player.toggle() : player.play(item, player.queue))}
              haptic="Medium"
              scaleTo={0.93}
            >
              <View
                style={[s.playBtn, { backgroundColor: colors.primary, ...shadows.primary }]}
              >
                <Icon
                  name={isPlaying ? 'pause' : 'play'}
                  size={28}
                  color={colors.textOnPrimary}
                />
              </View>
            </PressableScale>
          </View>

          {/* The percentage has nowhere to sit on a round button. */}
          {isDownloading && dlProgress >= 0 ? (
            <Text style={[s.dlProgress, { color: colors.textSecondary }]}>
              {toArabicNum(Math.round(dlProgress * 100))}٪
            </Text>
          ) : null}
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
  // The bars are the control, so the row is as tall as a finger needs.
  seekArea: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
  },
  waveBar: { flex: 1, marginHorizontal: 1, borderRadius: 1.5, minHeight: 3 },
  progressRow: { flexDirection: 'row', marginTop: 4 },
  progressTime: { fontSize: 11 },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 20,
  },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  dlProgress: { fontSize: 11, fontWeight: '600', marginTop: 10 },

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
