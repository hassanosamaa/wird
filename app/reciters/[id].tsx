import React, { useMemo } from 'react'
import { ActivityIndicator, SectionList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import {
  buildSurahUrl, parseSurahList, SURAH_NAMES,
  type Reciter, type ApiMoshaf,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, HeaderAction, SurfaceCard, ListRow, NumberTile,
  EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function makeItem(reciter: Reciter, moshaf: ApiMoshaf, surahId: number): AudioItem {
  return {
    slug: `r${reciter.id}-m${moshaf.id}-s${surahId}`,
    title: SURAH_NAMES[surahId] ?? `سورة ${surahId}`,
    sheikh: reciter.name ?? '',
    category: 'quran',
    parentId: String(reciter.id ?? ''),
    order: surahId,
    duration: '--:--',
    size: '~',
    description: '',
    published: true,
    version: 1,
    url: buildSurahUrl(String(moshaf.server ?? ''), surahId),
  }
}

interface SurahSection {
  moshaf: ApiMoshaf
  data: number[]
}

export default function ReciterDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data: string }>()
  const player = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()
  const { hasReciter, addReciter, removeReciter } = useFavorites()

  const reciter: Reciter | null = useMemo(() => {
    try { return JSON.parse(params.data) } catch { return null }
  }, [params.data])

  const sections: SurahSection[] = useMemo(() => {
    if (!reciter?.moshaf) return []
    return reciter.moshaf.map((m) => ({
      moshaf: m,
      data: parseSurahList(m.surah_list),
    }))
  }, [reciter])

  if (!reciter) {
    return (
      <Screen>
        <ScreenHeader title="القارئ" />
        <EmptyState icon="mic" title="تعذّر عرض بيانات القارئ" />
      </Screen>
    )
  }

  const isFav = hasReciter(reciter.id ?? '')
  const totalSurahs = sections.reduce((sum, sec) => sum + sec.data.length, 0)

  const toggleFav = () => {
    if (isFav) {
      removeReciter(reciter.id ?? '')
    } else {
      addReciter({
        id: reciter.id ?? '',
        name: reciter.name ?? 'قارئ',
        moshafCount: reciter.moshaf?.length ?? 0,
      })
    }
  }

  return (
    <Screen>
      <ScreenHeader
        title={reciter.name ?? 'قارئ'}
        subtitle={`${toArabicNum(reciter.moshaf?.length ?? 0)} رواية · ${toArabicNum(totalSurahs)} سورة`}
        right={
          <HeaderAction
            icon="heart"
            onPress={toggleFav}
            tint={isFav ? colors.error : colors.textSecondary}
            active={isFav}
          />
        }
      />

      <SectionList
        sections={sections}
        keyExtractor={(item, idx) => `${idx}-${item}`}
        contentContainerStyle={s.list}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => {
          const allItems = section.data.map((id) => makeItem(reciter, section.moshaf, id))
          return (
            <View style={s.sectionHeader}>
              <PressableScale
                onPress={() => allItems.length > 0 && player.play(allItems[0], allItems)}
                haptic="Medium"
                scaleTo={0.94}
              >
                <View
                  style={[
                    s.playAll,
                    { backgroundColor: colors.primary, borderRadius: radius.md, ...shadows.primary },
                  ]}
                >
                  <Icon name="play" size={14} color={colors.textOnPrimary} />
                  <Text style={[s.playAllText, { color: colors.textOnPrimary }]}>
                    تشغيل الكل
                  </Text>
                </View>
              </PressableScale>

              <View style={s.flex}>
                <Text
                  style={[
                    s.sectionTitle,
                    { color: colors.textPrimary, fontSize: typography.subtitle },
                  ]}
                  numberOfLines={1}
                >
                  {section.moshaf.name ?? 'رواية'}
                </Text>
                <Text style={[s.sectionMeta, { color: colors.textSecondary }]}>
                  {toArabicNum(section.data.length)} سورة
                </Text>
              </View>
            </View>
          )
        }}
        renderItem={({ item: surahId, section, index }) => {
          const audioItem = makeItem(reciter, section.moshaf, surahId)
          const active = player.current?.slug === audioItem.slug
          const isPlaying = active && player.playing

          return (
            <Stagger index={index}>
              <ListRow
                title={SURAH_NAMES[surahId] ?? `سورة ${surahId}`}
                active={active}
                leading={<NumberTile value={surahId} active={active} />}
                noChevron
                trailing={
                  <View style={s.trailing}>
                    <DownloadButton item={audioItem} />
                    <View
                      style={[
                        s.playDot,
                        {
                          borderRadius: radius.full,
                          backgroundColor: isPlaying
                            ? colors.primary
                            : alpha(colors.primary, 0.12),
                        },
                      ]}
                    >
                      <Icon
                        name={isPlaying ? 'pause' : 'play'}
                        size={16}
                        color={isPlaying ? colors.textOnPrimary : colors.primary}
                      />
                    </View>
                  </View>
                }
                onPress={() => {
                  // Tapping the track that is already loaded pauses/resumes it;
                  // calling play() again would tear the player down and restart.
                  if (active) { player.toggle(); return }
                  const allItems = section.data.map((id) => makeItem(reciter, section.moshaf, id))
                  player.play(audioItem, allItems)
                }}
              />
            </Stagger>
          )
        }}
        ListEmptyComponent={
          <EmptyState icon="mic" title="لا توجد روايات متاحة لهذا القارئ" />
        }
      />
    </Screen>
  )
}

/** Save / saved / in-progress control for one recitation. */
function DownloadButton({ item }: { item: AudioItem }) {
  const player = usePlayer()
  const { colors } = useTokens()

  const saved = player.downloaded.has(item.slug)
  const progress = player.downloading.get(item.slug)

  if (saved) {
    return <Icon name="check" size={17} color={colors.success} />
  }
  if (progress !== undefined) {
    return <ActivityIndicator size="small" color={colors.primary} />
  }
  return (
    <PressableScale
      onPress={() => player.download(item)}
      haptic="Light"
      scaleTo={0.85}
    >
      <Icon name="download" size={18} color={colors.iconInactive} />
    </PressableScale>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  flex: { flex: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    marginBottom: 4,
  },
  sectionTitle: { fontWeight: '700', textAlign: 'right' },
  sectionMeta: { fontSize: 11, textAlign: 'right', marginTop: 1 },
  playAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  playAllText: { fontWeight: '700', fontSize: 13 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  playDot: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
