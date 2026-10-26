import React, { useMemo, useState } from 'react'
import { FlatList, View, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { getAzkarCategories, type AzkarCategory } from '@/api'
import { useApi } from '@/hooks/useApi'
import { normalizeAr } from '@/data'
import {
  Screen, ScreenHeader, SearchField, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTokens } from '@/theme/ThemeProvider'

export default function AzkarScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const [search, setSearch] = useState('')
  const { data: cats, loading, error } = useApi(getAzkarCategories)

  const filtered = useMemo(() => {
    if (!cats) return []
    if (!search.trim()) return cats
    const q = normalizeAr(search)
    return cats.filter((c) => normalizeAr(c.TITLE ?? '').includes(q))
  }, [cats, search])

  const renderItem = ({ item, index }: { item: AzkarCategory; index: number }) => (
    <Stagger index={index}>
      <ListRow
        title={item.TITLE}
        titleLines={2}
        leading={<IconBadge icon="beads" color={colors.secondary} />}
        onPress={() =>
          router.push({
            pathname: '/azkar/[id]',
            params: { id: String(item.ID), title: item.TITLE },
          })
        }
      />
    </Stagger>
  )

  return (
    <Screen>
      <ScreenHeader
        title="الأذكار والأدعية"
        subtitle="حصّن يومك بذكر الله"
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      <View style={s.searchBlock}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="ابحث في الأذكار…"
        />
      </View>

      {loading ? <SkeletonList count={8} /> : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {!loading && !error ? (
        <FlatList
          data={filtered}
          keyExtractor={(c) => String(c.ID)}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<EmptyState icon="beads" title="لا توجد أذكار مطابقة" />}
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  searchBlock: { marginHorizontal: 16, marginBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
