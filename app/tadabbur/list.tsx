import React, { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SearchField, SegmentedControl, Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { MEMORIZE_COVER, toArabicNum } from '@/memorizeMap'
import { INDEXES, indexGroups, type IndexKind } from '@/tadabburIndexes'

const ENTITY_TABS = [
  { value: 'persons' as const, label: 'الأعلام' },
  { value: 'places' as const, label: 'الأماكن' },
]

/**
 * One index as a list of its groups — the names, the themes, the days, the
 * prophets, the states. Tapping a group opens its passages.
 */
export default function IndexListScreen() {
  const router = useRouter()
  const { kind } = useLocalSearchParams<{ kind: IndexKind }>()
  const meta = INDEXES.find((m) => m.kind === kind)
  const [sub, setSub] = useState<'persons' | 'places'>('persons')
  const [q, setQ] = useState('')

  const groups = useMemo(() => indexGroups(kind, sub), [kind, sub])
  const shown = q.trim() ? groups.filter((g) => g.title.includes(q.trim())) : groups
  const searchable = kind === 'entities' || kind === 'khatma'

  // Pinned under the cover: the tabs and the search stay while the list scrolls.
  const header = kind === 'entities' ? (
    <View style={s.top}>
      {kind === 'entities' ? (
        <SegmentedControl segments={ENTITY_TABS} selected={sub} onSelect={setSub} />
      ) : null}
      {searchable && kind === 'entities' ? (
        <SearchField value={q} onChangeText={setQ} placeholder="ابحث عن اسم أو مكان" />
      ) : null}
    </View>
  ) : undefined

  return (
    <CoverListPage
      cover={MEMORIZE_COVER}
      title={meta?.title ?? 'فهرس'}
      meta={meta?.hint ?? ''}
      data={shown}
      keyExtractor={(g) => g.key}
      extraData={sub}
      keyboardShouldPersistTaps="handled"
      pinned={header}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.title}
            subtitle={item.subtitle}
            titleLines={2}
            leading={
              kind === 'timeline' || kind === 'khatma'
                ? undefined
                : <GlassNum value={toArabicNum(index + 1)} />
            }
            onPress={() =>
              router.push({
                pathname: '/tadabbur/group',
                params: { kind, key: item.key, sub },
              } as never)
            }
          />
        </Stagger>
      )}
    />
  )
}

const s = StyleSheet.create({
  top: { gap: 10 },
})
