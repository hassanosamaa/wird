import React from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '@/components/Icons'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassRow } from '@/components/CoverPage'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { MEMORIZE_COVER } from '@/memorizeMap'
import { INDEXES, type IndexMeta } from '@/tadabburIndexes'

/**
 * فهارس التدبّر — the six indexes built over the thematic sections: the
 * similar ayat, ayat for one's state, the Quran's duas, the prophets in
 * order, names and places, and a thematic khatma.
 */
export default function TadabburIndexesScreen() {
  const router = useRouter()

  const open = (m: IndexMeta) =>
    router.push(
      (m.kind === 'mutashabihat'
        ? '/tadabbur/similar'
        : { pathname: '/tadabbur/list', params: { kind: m.kind } }) as never
    )

  return (
    <CoverListPage
      cover={MEMORIZE_COVER}
      title="فهارس التدبّر"
      meta="مداخل إلى القرآن من زوايا مختلفة"
      data={INDEXES}
      keyExtractor={(m) => m.kind}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.title}
            subtitle={item.hint}
            leading={<IndexIcon name={item.icon} />}
            onPress={() => open(item)}
          />
        </Stagger>
      )}
    />
  )
}

function IndexIcon({ name }: { name: IndexMeta['icon'] }) {
  const { colors } = useTokens()
  return (
    <View
      style={{
        width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
        backgroundColor: alpha(colors.primary, 0.14),
      }}
    >
      <Icon name={name} size={22} color={colors.primary} />
    </View>
  )
}
