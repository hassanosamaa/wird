import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getSuwar, type ApiSurah } from '@/api'
import { useQuranStore } from '@/store/quran'
import { Icon } from '@/components/Icons'
import {
  Screen, SearchField, SurfaceCard, SkeletonList, ErrorState, EmptyState, Stagger, IconBadge,
} from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { PlaylistControls, PlaylistPage, TrackRow } from '@/components/Playlist'
import { useTokens } from '@/theme/ThemeProvider'

const QURAN_COVER = require('../../assets/bgSounds/quranBg.jpg')
const SURAH_THUMB = require('../../assets/bgSounds/quranMiniCard.jpg')

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The Quran tab: reading only. Listening to a surah lives under the
 * reciters, so the reading/listening switch is gone and every row opens the
 * mushaf. Laid out like the other list pages, with the cover pinned on top.
 */
export default function SurahsScreen() {
  const router = useRouter()
  const { colors, typography, radius } = useTokens()
  const { lastRead } = useQuranStore()

  const [surahs, setSurahs] = useState<ApiSurah[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getSuwar()
      .then(setSurahs)
      .catch(() => setError('تعذّر تحميل السور'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const filtered = useMemo(() => {
    const t = query.trim()
    if (!t) return surahs
    return surahs.filter(
      (s) => String(s.name ?? '').includes(t) || String(s.id ?? '').includes(t),
    )
  }, [surahs, query])

  const handleSurah = (item: ApiSurah) => {
    const id = Number(item.id ?? 0)
    if (!id) return
    router.push(`/quran/${id}` as any)
  }

  const renderItem = ({ item, index }: { item: ApiSurah; index: number }) => {
    const num = Number(item.id ?? 0)
    const isMakki = Number(item.makkia ?? 1) === 1
    const startPage = Number(item.start_page ?? 0)
    const origin = isMakki ? 'مكية' : 'مدنية'

    return (
      <Stagger index={index}>
        <TrackRow
          cover={SURAH_THUMB}
          title={item.name ?? `سورة ${num}`}
          subtitle={[toArabicNum(num), origin, startPage ? `صفحة ${toArabicNum(startPage)}` : null]
            .filter(Boolean).join(' · ')}
          active={false}
          playing={false}
          onPress={() => handleSurah(item)}
        />
      </Stagger>
    )
  }

  return (
    <Screen pattern={false} safeTop={false}>
      <PlaylistPage
        cover={QURAN_COVER}
        title="القرآن الكريم"
        meta="١١٤ سورة · قراءة"
        data={loading || error ? [] : filtered}
        keyExtractor={(item) => String(item.id ?? Math.random())}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // The search stays pinned under the cover; «آخر قراءة» scrolls away.
        pinned={
          <View style={s.searchRow}>
            <View style={s.flex}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="ابحث عن سورة…"
              />
            </View>
            {/* Search the words of the Quran itself — works with no
                connection once the mushaf is downloaded. */}
            <PressableScale
              onPress={() => router.push({ pathname: '/quran/search', params: query.trim() ? { q: query.trim() } : {} } as never)}
              haptic="Light"
              scaleTo={0.92}
            >
              <View style={[s.ayahSearch, { backgroundColor: colors.primary, borderRadius: radius.lg }]}>
                <Icon name="search" size={18} color={colors.textOnPrimary} />
                <Text style={[s.ayahSearchTxt, { color: colors.textOnPrimary }]}>في الآيات</Text>
              </View>
            </PressableScale>
          </View>
        }
        ListHeaderComponent={
          <PlaylistControls>
            <View style={s.tools}>
              {/* Resume reading */}
              {lastRead ? (
                <PressableScale
                  onPress={() => router.push(`/quran/${lastRead.surahId}` as any)}
                  haptic="Light"
                  scaleTo={0.98}
                >
                  <SurfaceCard tone accent={colors.secondary}>
                    <View style={s.lastReadRow}>
                      <IconBadge icon="bookmark" color={colors.secondary} size={40} />
                      <View style={s.flex}>
                        <Text style={[s.lastReadLabel, { color: colors.textSecondary }]}>
                          آخر قراءة
                        </Text>
                        <Text
                          style={[s.lastReadSurah, { color: colors.secondary, fontSize: typography.body }]}
                        >
                          {lastRead.surahName} · آية {toArabicNum(lastRead.ayahNum)}
                        </Text>
                      </View>
                      <Icon name="arrow" size={15} color={colors.secondary} />
                    </View>
                  </SurfaceCard>
                </PressableScale>
              ) : null}

            </View>
          </PlaylistControls>
        }
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={8} />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : (
            <EmptyState
              icon="book"
              title="لا توجد سورة بهذا الاسم"
              hint="تبحث عن كلمة داخل الآيات؟ اضغط «في الآيات» بجانب خانة البحث."
            />
          )
        }
      />
    </Screen>
  )
}

const s = StyleSheet.create({
  tools: { gap: 12, marginTop: 16 },
  flex: { flex: 1 },
  lastReadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lastReadLabel: { fontSize: 11, textAlign: 'start' },
  lastReadSurah: { fontWeight: '700', textAlign: 'start', marginTop: 2 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ayahSearch: {
    height: 50, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  ayahSearchTxt: { fontSize: 13, fontWeight: '700' },
})
