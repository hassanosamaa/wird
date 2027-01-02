import React, { useCallback, useEffect, useState } from 'react'
import { Image, SectionList, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getVideos, type ApiVideo } from '@/api'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SurfaceCard, SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { clock } from '@/prophetStories'
import { useVideoPlaces } from '@/store/videoPlace'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

interface Section {
  title: string
  data: ApiVideo[]
}

/** Readable label from the video URL's filename, as the API gives no title. */
function videoLabel(video: ApiVideo, reciter: string, index: number) {
  const file = video.video_url?.split('/').pop()?.split('?')[0] ?? ''
  const name = decodeURIComponent(file)
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim()
  // Filenames are usually just the reciter's slug, which adds nothing.
  if (!name || name.toLowerCase().replace(/\s/g, '') === reciter.toLowerCase().replace(/\s/g, '')) {
    return `${reciter} · مقطع ${index + 1}`
  }
  return name
}

export default function VideosScreen() {
  const router = useRouter()
  const places = useVideoPlaces((st) => st.places)
  const { colors, radius, typography } = useTokens()

  const [sections, setSections] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getVideos('ar')
      .then((reciters) => {
        setSections(
          reciters
            .filter((r) => r.videos && r.videos.length > 0)
            .map((r) => ({ title: r.reciter_name ?? 'قارئ', data: r.videos ?? [] })),
        )
      })
      .catch(() => setError('تعذّر تحميل الفيديوهات'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  /** Play inside the app, never hand the URL to an external browser. */
  const watch = (video: ApiVideo, title: string) => {
    if (!video.video_url) return
    router.push({
      pathname: '/watch',
      params: {
        url: video.video_url,
        title,
        poster: video.video_thumb_url ?? '',
      },
    })
  }

  return (
    <Screen>
      <ScreenHeader
        title="الفيديوهات"
        subtitle={sections.length ? `${sections.length} قارئ` : undefined}
      />

      {loading ? <SkeletonList count={5} /> : null}
      {error && !loading ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error ? (
        <SectionList
          sections={sections}
          extraData={places}
          keyExtractor={(item, i) => String(item.id ?? `${item.video_url}-${i}`)}
          contentContainerStyle={s.list}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          renderSectionHeader={({ section }) => (
            <View style={s.sectionHeader}>
              <View style={s.spacer} />
              <Text
                style={[
                  s.sectionTitle,
                  { color: colors.primary, fontSize: typography.subtitle },
                ]}
              >
                {section.title}
              </Text>
              <Icon name="headphones" size={15} color={colors.primary} />
            </View>
          )}
          renderItem={({ item, index, section }) => {
            const label = videoLabel(item, section.title, index)
            const place = item.video_url ? places[item.video_url] : undefined
            return (
              <Stagger index={index}>
                <PressableScale
                  onPress={() => watch(item, label)}
                  haptic="Light"
                  scaleTo={0.97}
                >
                  <SurfaceCard padding={0} style={s.card}>
                    {/* Thumbnail with a play affordance */}
                    <View style={s.thumbWrap}>
                      {item.video_thumb_url ? (
                        <Image
                          source={{ uri: item.video_thumb_url }}
                          style={StyleSheet.absoluteFill}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            StyleSheet.absoluteFill,
                            { backgroundColor: alpha(colors.primary, 0.12) },
                          ]}
                        />
                      )}
                      <View
                        style={[
                          s.playOverlay,
                          { backgroundColor: alpha('#000000', 0.28) },
                        ]}
                      >
                        <View
                          style={[
                            s.playCircle,
                            { backgroundColor: alpha('#000000', 0.55), borderRadius: radius.full },
                          ]}
                        >
                          <Icon name="play" size={22} color="#FFFFFF" />
                        </View>
                      </View>
                    </View>

                    <View style={s.cardBody}>
                      <Text
                        style={[s.videoTitle, { color: colors.textPrimary }]}
                      >
                        {label}
                      </Text>
                      <Text style={[s.videoMeta, { color: colors.textSecondary }]}>
                        {section.title} · {place ? `وقفت عند ${clock(place.position)} من ${clock(place.duration)}` : 'يُشغَّل داخل التطبيق'}
                      </Text>
                    </View>
                  </SurfaceCard>
                </PressableScale>
              </Stagger>
            )
          }}
          ListEmptyComponent={
            <EmptyState icon="play" title="لا تتوفر فيديوهات" />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 12 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 18,
    marginBottom: 4,
  },
  spacer: { flex: 1 },
  sectionTitle: { fontWeight: '700' },
  card: { overflow: 'hidden' },
  thumbWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  playOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { padding: 14 },
  videoTitle: { fontSize: 14, fontWeight: '600', textAlign: 'start' },
  videoMeta: { fontSize: 11, marginTop: 4, textAlign: 'start' },
})
