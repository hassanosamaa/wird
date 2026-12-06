import React, { useMemo, useState } from 'react'
import {
  Platform, StyleSheet, Text, View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { RiwayaSheet } from '@/components/RiwayaSheet'
import { normalizeAr } from '@/data'
import { getReciters, getRiwayat, parseSurahList, type Reciter } from '@/api'
import { useApi } from '@/hooks/useApi'
import { useFavorites } from '@/store/favorites'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, SearchField, SkeletonList, ErrorState, EmptyState, Stagger, useFogPalette,
} from '@/components/ui'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage, TrackRow } from '@/components/Playlist'
import { useTokens } from '@/theme/ThemeProvider'

const LISTEN_COVER = require('../../assets/bgSounds/ListenBg.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export default function RecitersScreen() {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const router = useRouter()
  const { colors, radius } = useTokens()
  const { hasReciter, addReciter, removeReciter } = useFavorites()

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

  const [riwayaOpen, setRiwayaOpen] = useState(false)

  const toggleFav = (r: Reciter) => {
    const id = r.id ?? ''
    if (hasReciter(id)) removeReciter(id)
    else addReciter({ id, name: r.name ?? 'قارئ', moshafCount: r.moshaf?.length ?? 0 })
  }

  const renderItem = ({ item: r, index }: { item: Reciter; index: number }) => {
    const firstMoshaf = r.moshaf?.[0]
    const suwarCount =
      parseSurahList(firstMoshaf?.surah_list).length ||
      Number(firstMoshaf?.surah_total ?? 0)
    const isFav = hasReciter(r.id ?? '')

    return (
      <Stagger index={index}>
        <TrackRow
          cover={LISTEN_COVER}
          title={r.name ?? 'قارئ'}
          subtitle={`${toArabicNum(suwarCount)} سورة · ${firstMoshaf?.name ?? ''}`}
          active={false}
          playing={false}
          onPress={() =>
            router.push({
              pathname: '/reciters/[id]',
              params: { id: String(r.id), data: JSON.stringify(r) },
            })
          }
          end={{
            icon: 'heart',
            label: isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة',
            tint: isFav ? colors.error : undefined,
            onPress: () => toggleFav(r),
          }}
        />
      </Stagger>
    )
  }

  // Laid out like the downloads page: the cover and the page's name at the
  // top, the search and the recitation under it, then every reciter as a row.
  // Pinned under the cover: the search and the riwaya stay while the
  // reciters scroll beneath them.
  const header = (
    <View>
      <View style={s.pinnedTools}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="ابحث عن قارئ…"
        />

        {riwayat?.length ? (
          <View>
            <PressableScale onPress={() => setRiwayaOpen(true)} haptic="Light" scaleTo={0.98}>
              <View
                style={[
                  s.riwayaBtn,
                  {
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: FOG_GLASS.rim,
                    backgroundColor: FOG_GLASS.fill,
                  },
                ]}
              >
                <Icon name="chevron" size={16} color={ON_FOG.muted} />
                <Text
                  style={[s.riwayaText, { color: ON_FOG.text }]}
                >
                  {chosen?.name ?? 'القراءة'}
                </Text>
                <Icon name="book" size={16} color={colors.primary} />
              </View>
            </PressableScale>

          </View>
        ) : null}
      </View>
    </View>
  )

  return (
    <FogScreen cover={LISTEN_COVER}>
      <PlaylistPage
        cover={LISTEN_COVER}
        fog
        fadeTail={72}
        title="الاستماع"
        meta={[
          reciters ? `${toArabicNum(filtered.length)} قارئ` : null,
          chosen?.name ?? null,
        ].filter(Boolean).join(' · ')}
        data={loading || error ? [] : filtered}
        keyExtractor={(r) => String(r.id)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        pinned={header}
        ListHeaderComponent={<View style={s.tools} />}
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={7} />
          ) : error ? (
            <ErrorState message={error} />
          ) : (
            <EmptyState
              icon="mic"
              title="لا يوجد قارئ بهذا الاسم"
              hint="جرّب اسمًا آخر أو غيّر الرواية."
            />
          )
        }
      />
      <RiwayaSheet
        visible={riwayaOpen}
        options={(riwayat ?? []).map((r) => ({ id: Number(r.id), name: r.name ?? '' }))}
        selected={rewayaId}
        onPick={setRewayaId}
        onClose={() => setRiwayaOpen(false)}
      />
    </FogScreen>
  )
}

const s = StyleSheet.create({
  tools: { height: 12 },
  pinnedTools: { gap: 10 },
  riwayaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  riwayaText: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'start' },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
})
