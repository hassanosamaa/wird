import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getSuwar, type ApiSurah } from '@/api'
import { useQuranStore } from '@/store/quran'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, SearchField, SegmentedControl, ListRow, NumberTile,
  SurfaceCard, SkeletonList, ErrorState, EmptyState, Stagger, IconBadge,
} from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTokens } from '@/theme/ThemeProvider'

const MODES = [
  { value: 'reading' as const, label: 'قراءة', icon: 'book' as const },
  { value: 'listening' as const, label: 'استماع', icon: 'headphones' as const },
]

export default function SurahsScreen() {
  const router = useRouter()
  const { colors, typography } = useTokens()
  const { tabMode, setTabMode, lastRead } = useQuranStore()

  const [surahs, setSurahs] = useState<ApiSurah[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getSuwar('ar')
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
    router.push((tabMode === 'reading' ? `/quran/${id}` : `/surahs/${id}`) as any)
  }

  const renderItem = ({ item, index }: { item: ApiSurah; index: number }) => {
    const num = Number(item.id ?? 0)
    const isMakki = Number(item.makkia ?? 1) === 1
    const startPage = Number(item.start_page ?? 0)
    const origin = isMakki ? 'مكية' : 'مدنية'

    return (
      <Stagger index={index}>
        <ListRow
          title={item.name ?? `سورة ${num}`}
          subtitle={startPage ? `${origin} · صفحة ${startPage}` : origin}
          leading={<NumberTile value={num} />}
          noChevron
          trailing={
            <Icon
              name={tabMode === 'reading' ? 'book' : 'play'}
              size={18}
              color={colors.primary}
            />
          }
          onPress={() => handleSurah(item)}
        />
      </Stagger>
    )
  }

  return (
    <Screen>
      <ScreenHeader
        title="القرآن الكريم"
        subtitle="١١٤ سورة"
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      {/* Resume reading */}
      {lastRead && tabMode === 'reading' ? (
        <PressableScale
          onPress={() => router.push(`/quran/${lastRead.surahId}` as any)}
          haptic="Light"
          scaleTo={0.98}
          style={s.block}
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
                  {lastRead.surahName} · آية {lastRead.ayahNum}
                </Text>
              </View>
              <Icon name="arrow" size={15} color={colors.secondary} />
            </View>
          </SurfaceCard>
        </PressableScale>
      ) : null}

      <SegmentedControl
        segments={MODES}
        selected={tabMode}
        onSelect={setTabMode}
        style={s.block}
      />

      <View style={s.block}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث عن سورة…"
        />
      </View>

      {loading ? <SkeletonList count={8} /> : null}
      {error && !loading ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error ? (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id ?? Math.random())}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState icon="book" title="لا توجد سورة بهذا الاسم" />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  block: { marginHorizontal: 16, marginBottom: 12 },
  flex: { flex: 1 },
  lastReadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lastReadLabel: { fontSize: 11, textAlign: 'right' },
  lastReadSurah: { fontWeight: '700', textAlign: 'right', marginTop: 2 },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
