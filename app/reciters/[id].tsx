import React, { useMemo, useState } from 'react'
import { FlatList, ActivityIndicator, SectionList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  parseSurahList, SURAH_NAMES,
  type Reciter, type ApiMoshaf,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { surahAudioItem } from '@/recitation'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, HeaderAction, SurfaceCard, ListRow, NumberTile,
  EmptyState, Stagger, IconBadge,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}


interface SurahSection {
  moshaf: ApiMoshaf
  data: number[]
}

export default function ReciterDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data: string }>()
  const player = usePlayer()
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const { hasReciter, addReciter, removeReciter } = useFavorites()

  /**
   * Which recitation is open, by moshaf id.
   *
   * The page used to lay every recitation out at once, one after another,
   * so a reciter with five of them opened on six hundred rows and the
   * question of which recording you wanted was answered by scrolling.
   * Now it is asked first.
   */
  const [openMoshaf, setOpenMoshaf] = useState<number | null>(null)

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

  // One recitation is no choice at all, so it opens straight away.
  const only = sections.length === 1 ? sections[0] : null
  const chosen =
    only ?? sections.find((sec) => Number(sec.moshaf.id) === openMoshaf) ?? null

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
        subtitle={
          chosen
            ? `${chosen.moshaf.name ?? 'رواية'} · ${toArabicNum(chosen.data.length)} سورة`
            : `${toArabicNum(reciter.moshaf?.length ?? 0)} رواية · ${toArabicNum(totalSurahs)} سورة`
        }
        // Backing out of a recitation returns to the list of them, not off
        // the page — unless there was only ever one to choose from.
        onBack={chosen && !only ? () => setOpenMoshaf(null) : undefined}
        right={
          <HeaderAction
            icon="heart"
            onPress={toggleFav}
            tint={isFav ? colors.error : colors.textSecondary}
            active={isFav}
          />
        }
      />

      {!chosen ? (
        <FlatList
          data={sections}
          keyExtractor={(sec) => String(sec.moshaf.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: sec, index }) => (
            <Stagger index={index}>
              <ListRow
                title={sec.moshaf.name ?? 'رواية'}
                subtitle={`${toArabicNum(sec.data.length)} سورة`}
                leading={<IconBadge icon="book" />}
                onPress={() => setOpenMoshaf(Number(sec.moshaf.id))}
              />
            </Stagger>
          )}
          ListEmptyComponent={
            <EmptyState icon="mic" title="لا توجد روايات متاحة لهذا القارئ" />
          }
        />
      ) : (
      <SectionList
        sections={[chosen]}
        keyExtractor={(item, idx) => `${idx}-${item}`}
        contentContainerStyle={s.list}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => {
          const allItems = section.data.map((id) => surahAudioItem(reciter, section.moshaf, id))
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

              <View style={s.flex} />
            </View>
          )
        }}
        renderItem={({ item: surahId, section, index }) => {
          const audioItem = surahAudioItem(reciter, section.moshaf, surahId)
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
                    {/* Plays without leaving the list; the row itself opens
                        the surah, which is where saving it lives. */}
                    <PressableScale
                      onPress={() => {
                        if (active) { player.toggle(); return }
                        const all = section.data.map((sid) =>
                          surahAudioItem(reciter, section.moshaf, sid))
                        player.play(audioItem, all)
                      }}
                      haptic="Light"
                      scaleTo={0.88}
                    >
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
                    </PressableScale>
                  </View>
                }
                // The row opens the surah rather than starting it. Saving it
                // for offline belongs on that page, and an icon per row was
                // putting the same control a hundred and fourteen times in a
                // list most people scroll past.
                onPress={() => router.push(`/audio/${audioItem.slug}` as never)}
              />
            </Stagger>
          )
        }}
        ListEmptyComponent={
          <EmptyState icon="book" title="لا توجد سور في هذه الرواية" />
        }
      />
      )}
    </Screen>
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
