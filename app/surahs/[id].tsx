import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import {
  getReciters, buildSurahUrl, parseSurahList, SURAH_NAMES,
  type ApiReciter, type ApiMoshaf,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { PressableScale } from '@/components/PressableScale'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, HeaderAction, SearchField, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { normalizeAr } from '@/data'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'

function makeAudioItem(reciter: ApiReciter, moshaf: ApiMoshaf, surahId: number): AudioItem {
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

interface ReciterWithMoshaf { reciter: ApiReciter; moshaf: ApiMoshaf }

export default function SurahRecitersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { play, toggle, current, playing } = usePlayer()
  const { colors } = useTokens()
  const { hasSurah, addSurah, removeSurah } = useFavorites()

  const surahId = Number(id)
  const surahName = SURAH_NAMES[surahId] ?? `سورة ${surahId}`
  const isFav = hasSurah(surahId)

  const [items, setItems] = useState<ReciterWithMoshaf[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getReciters({ sura: surahId })
      .then((reciters) => {
        const list: ReciterWithMoshaf[] = []
        for (const r of reciters) {
          for (const m of r.moshaf ?? []) {
            const suwarList = parseSurahList(m.surah_list)
            if (suwarList.includes(surahId) || suwarList.length === 0) {
              list.push({ reciter: r, moshaf: m })
            }
          }
        }
        setItems(list)
      })
      .catch(() => setError('تعذّر تحميل القراء'))
      .finally(() => setLoading(false))
  }, [surahId])

  useEffect(load, [load])

  const filtered = useMemo(() => {
    if (!search.trim()) return items
    const q = normalizeAr(search)
    return items.filter((x) => normalizeAr(x.reciter.name ?? '').includes(q))
  }, [items, search])

  const handlePlay = (reciter: ApiReciter, moshaf: ApiMoshaf) => {
    const item = makeAudioItem(reciter, moshaf, surahId)

    // Already the loaded track — pause/resume instead of restarting it.
    if (current?.slug === item.slug) { toggle(); return }

    const suwarList = parseSurahList(moshaf.surah_list)
    const allSurahs = suwarList.length > 0 ? suwarList : [surahId]
    const queue = allSurahs.map((sid) => makeAudioItem(reciter, moshaf, sid))
    play(item, queue)
  }

  return (
    <Screen>
      <ScreenHeader
        title={surahName}
        subtitle="اختر قارئًا للاستماع"
        right={
          <HeaderAction
            icon="heart"
            onPress={() =>
              isFav ? removeSurah(surahId) : addSurah({ id: surahId, name: surahName })
            }
            tint={isFav ? colors.error : colors.textSecondary}
            active={isFav}
          />
        }
      />

      {!loading && !error && items.length > 0 ? (
        <View style={s.searchBlock}>
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث عن قارئ…"
          />
        </View>
      ) : null}

      {loading ? <SkeletonList count={7} /> : null}
      {error && !loading ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error ? (
        <FlatList
          data={filtered}
          keyExtractor={(item) => `${item.reciter.id}-${item.moshaf.id}`}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item, index }) => {
            const slug = `r${item.reciter.id}-m${item.moshaf.id}-s${surahId}`
            const active = current?.slug === slug
            return (
              <Stagger index={index}>
                <ListRow
                  title={item.reciter.name ?? 'قارئ'}
                  subtitle={item.moshaf.name ?? ''}
                  active={active}
                  leading={<IconBadge icon="headphones" />}
                  noChevron
                  trailing={
                    <View style={s.trailing}>
                      <DownloadButton item={makeAudioItem(item.reciter, item.moshaf, surahId)} />
                      <Icon
                        name={active && playing ? 'pause' : 'play'}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                  }
                  onPress={() => handlePlay(item.reciter, item.moshaf)}
                />
              </Stagger>
            )
          }}
          ListEmptyComponent={
            <EmptyState
              icon="headphones"
              title={search ? 'لا يوجد قارئ بهذا الاسم' : 'لا يوجد قراء لهذه السورة'}
            />
          }
        />
      ) : null}
    </Screen>
  )
}

/** Save / saved / in-progress control for one recitation. */
function DownloadButton({ item }: { item: AudioItem }) {
  const player = usePlayer()
  const { colors } = useTokens()

  const saved = player.downloaded.has(item.slug)
  const progress = player.downloading.get(item.slug)

  if (saved) return <Icon name="check" size={17} color={colors.success} />
  if (progress !== undefined) return <ActivityIndicator size="small" color={colors.primary} />
  return (
    <PressableScale onPress={() => player.download(item)} haptic="Light" scaleTo={0.85}>
      <Icon name="download" size={18} color={colors.iconInactive} />
    </PressableScale>
  )
}

const s = StyleSheet.create({
  searchBlock: { marginHorizontal: 16, marginBottom: 12 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
