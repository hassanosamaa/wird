import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { searchAyahs, suggestWords, warmQuranSearch, type AyahHit } from '@/quranSearch'
import { SURAH_NAMES } from '@/api'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SearchField, SurfaceCard,
  EmptyState, Stagger,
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
  const [results, setResults] = useState<AyahHit[]>([])
  const [total, setTotal] = useState(0)
  const [closest, setClosest] = useState<string | undefined>()
  const [suggestions, setSuggestions] = useState<string[]>([])
  // The index is built once, on the first visit, after the screen is up.
  const [ready, setReady] = useState(false)
  const [searched, setSearched] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const list = useRef<FlatList<AyahHit>>(null)

  useEffect(() => {
    // A beat for the screen's own animation to finish first.
    const task = setTimeout(() => {
      warmQuranSearch()
      setReady(true)
    }, 250)
    return () => clearTimeout(task)
  }, [])

  // Everything is on the phone, so it searches as the reader types.
  const run = useCallback((text: string) => {
    const q = text.trim()
    if (q.length < 2) {
      setResults([]); setTotal(0); setClosest(undefined); setSuggestions([]); setSearched(false)
      return
    }
    const r = searchAyahs(q)
    setResults(r.hits)
    setTotal(r.total)
    setClosest(r.closest)
    setSuggestions(suggestWords(q))
    setSearched(true)
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [])

  useEffect(() => {
    if (!ready) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => run(query), 160)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [query, ready, run])

  const handleSearch = useCallback((text?: string) => {
    if (text != null) setQuery(text)
    if (ready) run(text ?? query)
  }, [query, ready, run])

  const renderItem = ({ item, index }: { item: AyahHit; index: number }) => {
    const surahNum = item.surah
    const surahName = `سورة ${SURAH_NAMES[surahNum] ?? toArabicNum(surahNum)}`

    return (
      <Stagger index={Math.min(index, 8)}>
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

      {suggestions.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={s.suggestScroll}
          contentContainerStyle={s.suggestRow}
        >
          {suggestions.map((w) => (
            <PressableScale key={w} onPress={() => handleSearch(w)} haptic="Light" scaleTo={0.94}>
              <View style={[s.chip, { borderColor: colors.borderControl, backgroundColor: colors.surface2, borderRadius: radius.sm }]}>
                <Text style={[s.chipTxt, { color: colors.textPrimary }]}>{w}</Text>
              </View>
            </PressableScale>
          ))}
        </ScrollView>
      ) : null}

      {!ready ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loadingText, { color: colors.textSecondary }]}>
            بنجهّز البحث…
          </Text>
        </View>
      ) : (
        <>
          {total > 0 ? (
            <Text style={[s.count, { color: colors.textSecondary }]}>
              {closest
                ? `مفيش «${query.trim()}» بالظبط — دي أقرب نتايج (${toArabicNum(total)})`
                : `${toArabicNum(total)} نتيجة`}
            </Text>
          ) : null}
          <FlatList
            ref={list}
            data={results}
            keyExtractor={(item) => String(item.number)}
            renderItem={renderItem}
            contentContainerStyle={s.list}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={8}
            windowSize={7}
            ListEmptyComponent={
              searched ? (
                <EmptyState
                  icon="search"
                  title="لا توجد نتائج"
                  hint={'لم نعثر على «' + query.trim() + '» في المصحف.'}
                />
              ) : (
                <EmptyState
                  icon="book"
                  title="ابحث في كلمات القرآن"
                  hint="اكتب كلمة أو أكثر، والنتايج والاقتراحات هتظهر وانت بتكتب — من غير نت."
                />
              )
            }
          />
        </>
      )}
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
  suggestScroll: { flexGrow: 0, marginBottom: 10 },
  suggestRow: { paddingHorizontal: 16, gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  chipTxt: { fontSize: 14, fontWeight: '600' },
  loadingText: { fontSize: 13 },
  count: { fontSize: 12, textAlign: 'start', paddingHorizontal: 20, marginBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  ayahTag: { paddingHorizontal: 8, paddingVertical: 3 },
  ayahTagText: { fontSize: 11, fontWeight: '600' },
  surahName: { fontSize: 14, fontWeight: '700' },
  ayahText: { textAlign: 'start' },
})
