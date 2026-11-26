import React, { useMemo, useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SegmentedControl, Stagger } from '@/components/ui'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { useTokens } from '@/theme/ThemeProvider'
import { MEMORIZE_COVER } from '@/memorizeMap'
import { indexGroups, itemPlace, type IndexItem, type IndexKind } from '@/tadabburIndexes'

/**
 * The passages of one group — a prophet's story, a day of the khatma, the
 * duas of a theme. Each opens the mushaf on its ayat, with the rest blurred.
 */
export default function IndexGroupScreen() {
  const router = useRouter()
  const { kind, key, sub } = useLocalSearchParams<{ kind: IndexKind; key: string; sub?: string }>()
  const group = useMemo(() => indexGroups(kind, sub).find((g) => g.key === key), [kind, key, sub])
  const [tab, setTab] = useState<'main' | 'extra'>('main')

  const items = (tab === 'extra' ? group?.extra?.items : group?.items) ?? []

  const open = (it: IndexItem) =>
    router.push(`/quran/${it.surah}?ayah=${it.from}&focusFrom=${it.from}&focusTo=${it.to}` as never)

  // Pinned under the cover: the two tabs stay while the passages scroll.
  const header = group?.extra ? (
    <View>
      <SegmentedControl
        segments={[
          { value: 'main' as const, label: 'القصة' },
          { value: 'extra' as const, label: group.extra.label },
        ]}
        selected={tab}
        onSelect={setTab}
      />
    </View>
  ) : undefined

  return (
    <CoverListPage
      cover={MEMORIZE_COVER}
      title={group?.title ?? ''}
      meta={group?.subtitle ?? ''}
      data={items}
      keyExtractor={(it, i) => `${it.surah}:${it.from}:${i}`}
      extraData={tab}
      pinned={header}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <ItemCard item={item} onPress={() => open(item)} />
        </Stagger>
      )}
    />
  )
}

function ItemCard({ item, onPress }: { item: IndexItem; onPress: () => void }) {
  const { colors, radius, typography } = useTokens()
  const glass = useGlass()
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985}>
      <View style={[s.card, { borderRadius: radius.xl, borderColor: glass.border, borderWidth: hair }]}>
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
        {item.ayahText ? (
          <Text
            style={[
              s.ayah,
              {
                color: colors.textPrimary,
                fontFamily: typography.arabicQuran,
                fontSize: 21,
                lineHeight: 21 * 1.9,
              },
            ]}
          >
            {item.ayahText}
          </Text>
        ) : (
          <Text style={[s.title, { color: colors.textPrimary }]}>{item.title}</Text>
        )}
        {item.note ? <Text style={[s.note, { color: colors.textSecondary }]}>{item.note}</Text> : null}
        <View style={s.foot}>
          <Icon name="mushaf" size={14} color={colors.primary} />
          <Text style={[s.place, { color: colors.primary }]}>{itemPlace(item)}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  top: { paddingTop: 8, paddingBottom: 14 },
  card: { overflow: 'hidden', padding: 16, gap: 8, marginBottom: 10 },
  title: { fontSize: 15.5, fontWeight: '700', lineHeight: 24, textAlign: 'left', writingDirection: 'rtl' },
  ayah: { textAlign: 'left', writingDirection: 'rtl' },
  note: { fontSize: 13, lineHeight: 21, textAlign: 'left', writingDirection: 'rtl' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  place: { fontSize: 12.5, fontWeight: '700' },
})
