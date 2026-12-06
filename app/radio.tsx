import React, { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { normalizeAr } from '@/data'
import { getRadios, type RadioStation } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import {
  Screen, ScreenHeader, SearchField, SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage, TrackRow } from '@/components/Playlist'

const RADIO_COVER = require('../assets/bgSounds/RadioBg.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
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
  const insets = useSafeAreaInsets()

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
    const streamItem = makeStreamItem(slug, st.name ?? 'إذاعة', st.url ?? '')

    return (
      <Stagger index={index}>
        <TrackRow
          cover={RADIO_COVER}
          title={st.name ?? 'إذاعة'}
          subtitle={active && player.playing ? '● يُبث الآن' : 'بث مباشر'}
          active={active}
          playing={active && player.playing}
          onPress={() => (active ? player.toggle() : player.play(streamItem))}
        />
      </Stagger>
    )
  }

  return (
    <FogScreen cover={RADIO_COVER}>
      <PlaylistPage
        cover={RADIO_COVER}
        fog
        fadeTail={72}
        title="الإذاعات"
        meta={[
          stations ? `${toArabicNum(filtered.length)} محطة` : null,
          'بث متواصل على مدار الساعة',
        ].filter(Boolean).join(' · ')}
        data={loading || error ? [] : filtered}
        keyExtractor={(st) => String(st.id)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // The search stays pinned under the cover while the stations scroll.
        pinned={
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث عن محطة…"
          />
        }
        ListHeaderComponent={<View style={s.tools} />}
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={7} />
          ) : error ? (
            <ErrorState message={error} />
          ) : (
            <EmptyState icon="radio" title="لا توجد محطة بهذا الاسم" />
          )
        }
      />
      {/* Back floats over the cover now that the stations are a page off the side panel. */}
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" />
    </FogScreen>
  )
}

const s = StyleSheet.create({
  tools: { marginTop: 16 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
})
