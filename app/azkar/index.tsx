import React, { useEffect, useMemo, useState } from 'react'
import { View, StyleSheet } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  getAzkarCategories, azkarAudio, AZKAR_MORNING_ID, AZKAR_EVENING_ID, type AzkarCategory,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'
import { useApi } from '@/hooks/useApi'
import { normalizeAr } from '@/data'
import {
  SearchField, SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { alpha } from '@/theme/tokens'
import { CoverListPage, GlassRow, GlassNum } from '@/components/CoverPage'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')

export default function AzkarScreen() {
  const router = useRouter()
  const player = usePlayer()
  const { colors } = useTokens()
  /*
   * Opened from the day's list, which knows which adhkar it meant.
   *
   * Seeded rather than locked: arriving at a list already narrowed to
   * "الصباح" is the whole point of the row, and clearing the box from there
   * gives back the full list, so nothing is hidden behind the link.
   */
  const { q } = useLocalSearchParams<{ q?: string }>()
  const [search, setSearch] = useState(typeof q === 'string' ? q : '')

  /*
   * Re-seeded whenever the route's term changes, not only on the first mount.
   *
   * The screen is kept alive between visits, so initial state alone meant the
   * second arrival still showed the first visit's term — two different links
   * landing on the same filtered list.
   */
  useEffect(() => {
    if (typeof q === 'string' && q) setSearch(q)
  }, [q])
  const { data: cats, loading, error } = useApi(getAzkarCategories)

  const filtered = useMemo(() => {
    if (!cats) return []
    if (!search.trim()) return cats
    const q = normalizeAr(search)
    return cats.filter((c) => normalizeAr(c.TITLE ?? '').includes(q))
  }, [cats, search])

  /*
   * Listening to a whole set from the list. The same slugs the set's own
   * page plays under, so a set started here shows as playing there too.
   * Morning and evening are one recording each; the rest are their adhkar's
   * clips one after another.
   */
  const playingSet = (id: number) => {
    const slug = player.current?.slug ?? ''
    return slug === `azkar-full-${id}` || slug.startsWith(`zikr-${id}-`)
  }

  const listen = (cat: AzkarCategory) => {
    const id = Number(cat.ID)
    if (playingSet(id)) { player.toggle(); return }
    const full = FULL_RECITATION[id]
    if (full) {
      player.play(audioItem(`azkar-full-${id}`, cat.TITLE, 'تلاوة كاملة', 0, { asset: full }))
      return
    }
    const queue = azkarAudio(id).map((url, i) =>
      audioItem(`zikr-${id}-${i}`, cat.TITLE, `الذكر ${toArabicNum(i + 1)}`, i, { url }),
    )
    if (queue.length) player.play(queue[0], queue)
  }

  const renderItem = ({ item, index }: { item: AzkarCategory; index: number }) => {
    const on = playingSet(Number(item.ID))
    const hasAudio = !!FULL_RECITATION[Number(item.ID)] || azkarAudio(Number(item.ID)).length > 0
    const playing = on && player.playing
    return (
      <Stagger index={index}>
        <GlassRow
          title={item.TITLE}
          titleLines={2}
          active={on}
          leading={<GlassNum value={toArabicNum(index + 1)} today={on} />}
          onPress={() =>
            router.push({
              pathname: '/azkar/[id]',
              params: { id: String(item.ID), title: item.TITLE },
            })
          }
          trailing={
            hasAudio ? (
              <PressableScale
                onPress={() => listen(item)}
                haptic="Light"
                scaleTo={0.85}
                accessibilityLabel={playing ? 'إيقاف' : 'استمع'}
              >
                <View
                  style={[
                    s.playChip,
                    { backgroundColor: on ? colors.primary : alpha(colors.primary, 0.14) },
                  ]}
                >
                  <Icon
                    name={playing ? 'pause' : 'play'}
                    size={15}
                    color={on ? colors.textOnPrimary : colors.primary}
                  />
                </View>
              </PressableScale>
            ) : (
              <Icon name="arrow" size={15} color={colors.iconInactive} />
            )
          }
        />
      </Stagger>
    )
  }

  const meta = cats ? `حصّن يومك بذكر الله · ${toArabicNum(cats.length)} قسم` : 'حصّن يومك بذكر الله'

  return (
    <CoverListPage
      cover={COVER}
      title="الأذكار والأدعية"
      meta={meta}
      pinned={
        <View style={s.search}>
          <SearchField value={search} onChangeText={setSearch} placeholder="ابحث في الأذكار…" />
        </View>
      }
      data={loading || error ? [] : filtered}
      keyExtractor={(c) => String(c.ID)}
      renderItem={renderItem}
      extraData={player.current?.slug ?? ''}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        loading ? (
          <SkeletonList count={8} />
        ) : error ? (
          <ErrorState message={error} />
        ) : (
          <EmptyState icon="beads" title="لا توجد أذكار مطابقة" />
        )
      }
    />
  )
}

/** Morning and evening each have one continuous recording. */
const FULL_RECITATION: Partial<Record<number, number>> = {
  [AZKAR_MORNING_ID]: require('../../assets/morning.m4a'),
  [AZKAR_EVENING_ID]: require('../../assets/evening.m4a'),
}

function audioItem(
  slug: string, title: string, sheikh: string, order: number,
  source: { url?: string; asset?: number },
): AudioItem {
  return {
    slug, title, sheikh, category: 'lectures', parentId: '', order,
    // Not 'مباشر': that would make the player treat it as a live stream.
    duration: '—', size: '—', description: '', published: true, version: 1,
    ...source,
  }
}

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const s = StyleSheet.create({
  search: {},
  playChip: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
})
