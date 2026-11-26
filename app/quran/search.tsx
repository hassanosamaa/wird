import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { searchQuran } from '@/quranApi'
import { SURAH_NAMES } from '@/api'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SearchField, SurfaceCard,
  EmptyState, ErrorState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export default function QuranSearchScreen() {
  const router = useRouter()
  const { colors, radius, shadows, typography } = useTokens()

  const { q: asked } = useLocalSearchParams<{ q?: string }>()
  const [query, setQuery] = useState(asked ?? '')
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSearch = useCallback(async (text?: string) => {
    const q = (text ?? query).trim()
    if (q.length < 2) return
    setLoading(true)
    setError(null)
    setSearched(false)
    try {
      const data = await searchQuran(q)
      setResults(data?.matches ?? [])
      setSearched(true)
    } catch {
      setError('البحث بدون إنترنت يعمل بعد تحميل المصحف من الإعدادات ← القراءة بدون إنترنت.')
    } finally {
      setLoading(false)
    }
  }, [query])

  // Arriving from the surah list with a word already typed: search it at once.
  useEffect(() => {
    if (asked && asked.trim().length >= 2) void handleSearch(asked)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const surahNum = item.surah?.number
    const surahName = item.surah?.name ?? SURAH_NAMES[surahNum] ?? `سورة ${surahNum}`

    return (
      <Stagger index={index}>
        <PressableScale
          onPress={() => router.push(`/quran/${surahNum}?ayah=${item.numberInSurah}` as any)}
          haptic="Light"
          scaleTo={0.98}
        >
          <SurfaceCard padding={16}>
            <View style={s.tagRow}>
              <View
                style={[
                  s.ayahTag,
                  {
                    backgroundColor: alpha(colors.secondary, 0.13),
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <Text style={[s.ayahTagText, { color: colors.secondary }]}>
                  آية {toArabicNum(item.numberInSurah)}
                </Text>
              </View>
              <View style={s.flex} />
              <Text style={[s.surahName, { color: colors.primary }]}>{surahName}</Text>
            </View>

            <Text
              style={[
                s.ayahText,
                {
                  color: colors.quranText,
                  fontSize: typography.quranDefault - 2,
                  lineHeight: (typography.quranDefault - 2) * typography.lineHeightArabic,
                },
              ]}
              numberOfLines={4}
            >
              {item.text}
            </Text>
          </SurfaceCard>
        </PressableScale>
      </Stagger>
    )
  }

  return (
    <Screen pattern="arabesque">
      <ScreenHeader title="البحث في القرآن" subtitle="ابحث في كلمات الذكر الحكيم" />

      <View style={s.searchRow}>
        <View style={s.flex}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="ابحث في كلمات القرآن…"
            onSubmit={() => handleSearch()}
            autoFocus
          />
        </View>
        <PressableScale onPress={() => handleSearch()} haptic="Medium" scaleTo={0.92}>
          <View
            style={[
              s.searchBtn,
              { backgroundColor: colors.primary, borderRadius: radius.lg, ...shadows.primary },
            ]}
          >
            <Icon name="search" size={19} color={colors.textOnPrimary} />
          </View>
        </PressableScale>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loadingText, { color: colors.textSecondary }]}>
            جارٍ البحث…
          </Text>
        </View>
      ) : null}

      {error && !loading ? (
        <ErrorState message={error} onRetry={() => handleSearch()} />
      ) : null}

      {!loading && !error ? (
        <>
          {results.length > 0 ? (
            <Text style={[s.count, { color: colors.textSecondary }]}>
              {toArabicNum(results.length)} نتيجة
            </Text>
          ) : null}
          <FlatList
            data={results}
            keyExtractor={(item) => String(item.number)}
            renderItem={renderItem}
            contentContainerStyle={s.list}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              searched ? (
                <EmptyState
                  icon="search"
                  title="لا توجد نتائج"
                  hint={'لم نعثر على «' + query + '» في المصحف.'}
                />
              ) : (
                <EmptyState
                  icon="book"
                  title="ابحث في كلمات القرآن"
                  hint="اكتب كلمة أو أكثر ثم اضغط بحث."
                />
              )
            }
          />
        </>
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  searchBtn: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { paddingVertical: 60, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 13 },
  count: { fontSize: 12, textAlign: 'start', paddingHorizontal: 20, marginBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  ayahTag: { paddingHorizontal: 8, paddingVertical: 3 },
  ayahTagText: { fontSize: 11, fontWeight: '600' },
  surahName: { fontSize: 14, fontWeight: '700' },
  ayahText: { textAlign: 'start' },
})
