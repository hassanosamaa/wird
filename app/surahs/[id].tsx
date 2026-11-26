import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  getReciters, parseSurahList, SURAH_NAMES,
  type ApiReciter, type ApiMoshaf,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { surahAudioItem } from '@/recitation'
import { rememberAudio } from '@/audioRegistry'
import { PressableScale } from '@/components/PressableScale'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, HeaderAction, SearchField, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { normalizeAr } from '@/data'
import { useTokens } from '@/theme/ThemeProvider'


interface ReciterWithMoshaf { reciter: ApiReciter; moshaf: ApiMoshaf }

export default function SurahRecitersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { play, toggle, current, playing } = usePlayer()
  const router = useRouter()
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
    const item = surahAudioItem(reciter, moshaf, surahId)

    // Already the loaded track — pause/resume instead of restarting it.
    if (current?.slug === item.slug) { toggle(); return }

    const suwarList = parseSurahList(moshaf.surah_list)
    const allSurahs = suwarList.length > 0 ? suwarList : [surahId]
    const queue = allSurahs.map((sid) => surahAudioItem(reciter, moshaf, sid))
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
                      {/* Plays without leaving the list; the row opens the
                          recitation's own page, which is where saving it for
                          offline lives. */}
                      <PressableScale
                        onPress={() => handlePlay(item.reciter, item.moshaf)}
                        haptic="Light"
                        scaleTo={0.85}
                      >
                        <Icon
                          name={active && playing ? 'pause' : 'play'}
                          size={20}
                          color={colors.primary}
                        />
                      </PressableScale>
                    </View>
                  }
                  onPress={() => {
                    const suwar = parseSurahList(item.moshaf.surah_list)
                    rememberAudio(
                      surahAudioItem(item.reciter, item.moshaf, surahId),
                      (suwar.length > 0 ? suwar : [surahId]).map((sid) =>
                        surahAudioItem(item.reciter, item.moshaf, sid)),
                    )
                    router.push(`/audio/${slug}` as never)
                  }}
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


const s = StyleSheet.create({
  searchBlock: { marginHorizontal: 16, marginBottom: 12 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
})
