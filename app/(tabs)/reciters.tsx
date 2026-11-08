import React, { useMemo, useRef, useState } from 'react'
import {
  ActionSheetIOS, FlatList, Platform, StyleSheet, Text, View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { Picker } from '@react-native-picker/picker'
import { normalizeAr } from '@/data'
import { getReciters, getRiwayat, parseSurahList, type Reciter } from '@/api'
import { useApi } from '@/hooks/useApi'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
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

  const chosen = riwayat?.find((r) => Number(r.id) === rewayaId)

  /**
   * Hands the choice to the phone.
   *
   * Twenty recitations with names as long as "قالون عن نافع من طريق أبي
   * نشيط" are what a platform list is for, and people already know how
   * their own one works. iOS has an action sheet to ask with; on Android
   * and the web the choice lives on a Picker sitting invisibly over the
   * button, so the tap lands on the system control and the button is only
   * what it looks like.
   */
  const pickerRef = useRef<Picker<number> | null>(null)

  const openRiwaya = () => {
    if (!riwayat?.length) return
    if (Platform.OS !== 'ios') return

    const names = riwayat.map((r) => r.name ?? '')
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'القراءة',
        options: [...names, 'إلغاء'],
        cancelButtonIndex: names.length,
      },
      (i) => {
        if (i >= 0 && i < riwayat.length) setRewayaId(Number(riwayat[i].id))
      },
    )
  }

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
        subtitle={reciters ? `${toArabicNum(filtered.length)} قارئ` : undefined}
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      <View style={s.searchRow}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="ابحث عن قارئ…"
        />
      </View>

      {riwayat?.length ? (
        <View style={s.riwayaRow}>
          <PressableScale onPress={openRiwaya} haptic="Light" scaleTo={0.98}>
            <View
              style={[
                s.riwayaBtn,
                {
                  borderRadius: radius.lg,
                  borderWidth,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Icon name="chevron" size={16} color={colors.textSecondary} />
              <Text
                style={[s.riwayaText, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {chosen?.name ?? 'القراءة'}
              </Text>
              <Icon name="book" size={16} color={colors.primary} />
            </View>
          </PressableScale>

          {Platform.OS !== 'ios' ? (
            <Picker
              ref={pickerRef}
              selectedValue={rewayaId}
              onValueChange={(v) => setRewayaId(Number(v))}
              mode="dialog"
              prompt="القراءة"
              // Invisible, but it is the thing being tapped: the styled
              // button underneath is only the face of it.
              style={s.pickerOverlay}
            >
              {riwayat.map((r) => (
                <Picker.Item
                  key={String(r.id)}
                  label={r.name ?? ''}
                  value={Number(r.id)}
                />
              ))}
            </Picker>
          ) : null}
        </View>
      ) : null}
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
  searchRow: { paddingHorizontal: 16, paddingBottom: 10 },
  riwayaRow: { paddingHorizontal: 16, paddingBottom: 14 },
  riwayaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 48,
  },
  riwayaText: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    right: 16,
    left: 16,
    height: 48,
    opacity: 0,
  },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
