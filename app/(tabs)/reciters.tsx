import React, { useMemo, useState } from 'react'
import { FlatList, Platform, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Picker } from '@react-native-picker/picker'
import { normalizeAr } from '@/data'
import { getReciters, getRiwayat, parseSurahList, type Reciter } from '@/api'
import { useApi } from '@/hooks/useApi'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, SearchField, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export default function RecitersScreen() {
  const router = useRouter()
  const { colors, radius } = useTokens()
  const { hasReciter } = useFavorites()

  const [rewayaId, setRewayaId] = useState(1)
  const [search, setSearch] = useState('')

  const { data: riwayat } = useApi(getRiwayat)
  const { data: reciters, loading, error } = useApi(
    () => getReciters({ rewaya: rewayaId }),
    [rewayaId],
  )

  const filtered = useMemo(() => {
    if (!reciters) return []
    if (!search.trim()) return reciters
    const q = normalizeAr(search)
    return reciters.filter((r) => normalizeAr(r.name ?? '').includes(q))
  }, [reciters, search])

  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const renderItem = ({ item: r, index }: { item: Reciter; index: number }) => {
    const firstMoshaf = r.moshaf?.[0]
    const suwarCount =
      parseSurahList(firstMoshaf?.surah_list).length ||
      Number(firstMoshaf?.surah_total ?? 0)
    const isFav = hasReciter(r.id ?? '')

    return (
      <Stagger index={index}>
        <ListRow
          title={r.name ?? 'قارئ'}
          subtitle={`${toArabicNum(suwarCount)} سورة · ${firstMoshaf?.name ?? ''}`}
          leading={<IconBadge icon="mic" color={colors.secondary} />}
          trailing={
            isFav ? (
              <Icon name="heart" size={16} color={colors.secondary} />
            ) : undefined
          }
          onPress={() =>
            router.push({
              pathname: '/reciters/[id]',
              params: { id: String(r.id), data: JSON.stringify(r) },
            })
          }
        />
      </Stagger>
    )
  }

  return (
    <Screen>
      <ScreenHeader
        title="القراء"
        subtitle={reciters ? `${toArabicNum(reciters.length)} قارئ` : undefined}
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      <View style={s.filterRow}>
        <View style={s.searchFlex}>
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث عن قارئ…"
          />
        </View>
        {riwayat ? (
          <View
            style={[
              s.pickerWrap,
              {
                borderRadius: radius.lg,
                borderWidth,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <Picker
              selectedValue={rewayaId}
              onValueChange={(v) => setRewayaId(Number(v))}
              style={{ color: colors.textPrimary, height: 48 }}
              dropdownIconColor={colors.textSecondary}
            >
              {riwayat.map((r) => (
                <Picker.Item
                  key={String(r.id)}
                  label={r.name ?? ''}
                  value={r.id}
                  color={Platform.OS === 'ios' ? colors.textPrimary : undefined}
                  style={{ backgroundColor: colors.surfaceSolid, color: colors.textPrimary }}
                />
              ))}
            </Picker>
          </View>
        ) : null}
      </View>

      {loading ? <SkeletonList count={7} /> : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {!loading && !error ? (
        <FlatList
          data={filtered}
          keyExtractor={(r) => String(r.id)}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState
              icon="mic"
              title="لا يوجد قارئ بهذا الاسم"
              hint="جرّب اسمًا آخر أو غيّر الرواية."
            />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchFlex: { flex: 1 },
  pickerWrap: { overflow: 'hidden', minWidth: 132, justifyContent: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
