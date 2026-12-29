import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SURAH_NAMES } from '@/api'
import { useMemorize } from '@/store/memorize'
import { hifzStats } from '@/hifz'
import { ayahCountOf } from '@/memorizeMap'
import { HifzProgress } from '@/components/HifzProgress'
import { HifzSheet } from '@/components/HifzSheet'
import { getSuwar, type ApiSurah } from '@/api'
import type { IconName } from '@/components/Icons'
import { useQuranStore } from '@/store/quran'
import { Icon } from '@/components/Icons'
import {
  Screen, SearchField, SurfaceCard, SkeletonList, ErrorState, EmptyState, Stagger, IconBadge, useFogPalette,
} from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { FogScreen } from '@/components/CoverPage'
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
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const router = useRouter()
  const { colors, typography, radius } = useTokens()
  const { lastRead } = useQuranStore()
  const insets = useSafeAreaInsets()
  const memPlan = useMemorize((st) => st.plan)
  const memorized = useMemorize((st) => st.memorized)
  const loose = useMemorize((st) => st.loose)
  const known = useMemo(() => hifzStats({ memorized, loose }).bySurah, [memorized, loose])
  /** The surah whose memorization is being marked, if any. */
  const [marking, setMarking] = useState<number | null>(null)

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
    const have = known[num] ?? 0
    const whole = have > 0 && have === ayahCountOf(num)

    return (
      <Stagger index={index}>
        <TrackRow
          cover={SURAH_THUMB}
          title={item.name ?? `سورة ${num}`}
          subtitle={[toArabicNum(num), origin, startPage ? `صفحة ${toArabicNum(startPage)}` : null,
            whole ? 'محفوظة' : have ? `حفظت ${toArabicNum(have)} من ${toArabicNum(ayahCountOf(num))}` : null]
            .filter(Boolean).join(' · ')}
          active={false}
          playing={false}
          onPress={() => handleSurah(item)}
          end={num ? {
            icon: whole ? 'check' : 'memorize',
            label: `علّم حفظك في سورة ${item.name ?? toArabicNum(num)}`,
            tint: have ? colors.secondary : undefined,
            onPress: () => setMarking(num),
          } : undefined}
        />
      </Stagger>
    )
  }

  return (
    <FogScreen cover={QURAN_COVER}>
      <PlaylistPage
        cover={QURAN_COVER}
        fog
        fadeTail={72}
        title="القرآن الكريم"
        meta="١١٤ سورة · قراءة"
        data={loading || error ? [] : filtered}
        keyExtractor={(item) => String(item.id ?? Math.random())}
        renderItem={renderItem}
        extraData={known}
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
              <View style={[s.ayahSearch, { backgroundColor: FOG_GLASS.onFill, borderColor: FOG_GLASS.onRim, borderRadius: radius.lg }]}>
                <Icon name="search" size={18} color={colors.primary} />
                <Text style={[s.ayahSearchTxt, { color: ON_FOG.text }]}>في الآيات</Text>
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

              {/* Out of the way while searching, so the results are on top. */}
              {query.trim() ? null : <HifzProgress />}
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

      {/* Over the cover: learning tajweed, and the map of the surah being
          memorized (the surah picker when none is chosen yet). */}
      <View style={[s.topActions, { top: insets.top + 10 }]} pointerEvents="box-none">
        <TopPill icon="school" label="اتعلم التجويد" onPress={() => router.push('/tajweed' as never)} />
        <TopPill
          icon="memorize"
          label="خريطة حفظي"
          a11y={memPlan ? `خريطة حفظ سورة ${SURAH_NAMES[memPlan.id] ?? toArabicNum(memPlan.id)}` : 'اختار السورة اللي هتحفظها'}
          onPress={() => router.push((memPlan ? '/quran/memorize' : '/quran/memorize-setup') as never)}
        />
      </View>

      <HifzSheet surah={marking} onClose={() => setMarking(null)} />
    </FogScreen>
  )
}

function TopPill({ icon, label, a11y, onPress }: { icon: IconName; label: string; a11y?: string; onPress: () => void }) {
  const { ON_FOG, FOG_BUTTONS } = useFogPalette()
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.93} accessibilityLabel={a11y ?? label}>
      <View style={[s.pill, { backgroundColor: FOG_BUTTONS.bg, borderColor: FOG_BUTTONS.border, borderRadius: radius.full }]}>
        <Icon name={icon} size={16} color={colors.primary} />
        <Text style={[s.pillTxt, { color: ON_FOG.text }]}>{label}</Text>
      </View>
    </PressableScale>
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
    height: 50, paddingHorizontal: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  ayahSearchTxt: { fontSize: 13, fontWeight: '700' },
  topActions: { position: 'absolute', start: 16, end: 16, flexDirection: 'row', justifyContent: 'flex-end', gap: 8, zIndex: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderWidth: 1 },
  pillTxt: { fontSize: 12.5, fontWeight: '700' },
})
