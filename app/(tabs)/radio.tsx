import React, { useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { normalizeAr } from '@/data'
import { getRadios, type RadioStation } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SearchField, SurfaceCard, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function makeStreamItem(id: string, title: string, url: string): AudioItem {
  return {
    slug: id, title, sheikh: 'بث مباشر', category: 'lectures',
    parentId: '', order: 0, duration: 'مباشر', size: '—',
    description: '', published: true, version: 1, url,
  }
}

export default function RadioScreen() {
  const player = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()
  const { hasRadio, addRadio, removeRadio } = useFavorites()

  const [search, setSearch] = useState('')
  const { data: stations, loading, error } = useApi(getRadios)

  const filtered = useMemo(() => {
    if (!stations) return []
    if (!search.trim()) return stations
    const q = normalizeAr(search)
    return stations.filter((s) => normalizeAr(s.name ?? '').includes(q))
  }, [stations, search])

  const renderItem = ({ item: st, index }: { item: RadioStation; index: number }) => {
    const slug = `radio-${st.id}`
    const active = player.current?.slug === slug
    const isPlaying = active && player.playing
    const isFav = hasRadio(st.id ?? '')
    const streamItem = makeStreamItem(slug, st.name ?? 'إذاعة', st.url ?? '')

    return (
      <Stagger index={index}>
        <SurfaceCard active={active}>
          <View style={s.row}>
            <View>
              <IconBadge
                icon="radio"
                color={active ? colors.primary : colors.secondary}
                size={46}
              />
              {isPlaying ? (
                <View
                  style={[
                    s.liveDot,
                    { backgroundColor: colors.error, borderColor: colors.surfaceSolid },
                  ]}
                />
              ) : null}
            </View>

            <View style={s.info}>
              <Text
                style={[s.name, { color: colors.textPrimary, fontSize: typography.body }]}
                numberOfLines={1}
              >
                {st.name ?? 'إذاعة'}
              </Text>
              <View style={s.liveRow}>
                <Icon name="wifi" size={12} color={colors.textSecondary} />
                <Text style={[s.liveTxt, { color: colors.textSecondary }]}>
                  بث مباشر على مدار الساعة
                </Text>
              </View>
            </View>

            <PressableScale
              onPress={() =>
                isFav
                  ? removeRadio(st.id ?? '')
                  : addRadio({ id: st.id ?? '', name: st.name ?? 'إذاعة', url: st.url ?? '' })
              }
              haptic="Light"
              scaleTo={0.85}
            >
              <Icon
                name="heart"
                size={19}
                color={isFav ? colors.secondary : colors.iconInactive}
              />
            </PressableScale>

            <PressableScale
              onPress={() => (active ? player.toggle() : player.play(streamItem))}
              haptic="Medium"
              scaleTo={0.9}
            >
              <View
                style={[
                  s.playBtn,
                  {
                    borderRadius: radius.full,
                    backgroundColor: isPlaying ? colors.primary : alpha(colors.primary, 0.14),
                    borderColor: isPlaying ? colors.primary : alpha(colors.primary, 0.3),
                  },
                  isPlaying ? shadows.primary : null,
                ]}
              >
                <Icon
                  name={isPlaying ? 'pause' : 'play'}
                  size={18}
                  color={isPlaying ? colors.textOnPrimary : colors.primary}
                />
              </View>
            </PressableScale>
          </View>
        </SurfaceCard>
      </Stagger>
    )
  }

  return (
    <Screen>
      <ScreenHeader
        title="الإذاعات"
        subtitle="بث متواصل على مدار الساعة"
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      <View style={s.searchBlock}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="ابحث عن محطة…"
        />
      </View>

      {loading ? <SkeletonList count={7} /> : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {!loading && !error ? (
        <FlatList
          data={filtered}
          keyExtractor={(st) => String(st.id)}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState icon="radio" title="لا توجد محطة بهذا الاسم" />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  searchBlock: { marginHorizontal: 16, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  info: { flex: 1 },
  name: { fontWeight: '600', textAlign: 'right' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  liveTxt: { fontSize: 11 },
  liveDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  playBtn: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
