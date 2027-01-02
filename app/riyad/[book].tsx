import React, { useEffect, useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { RIYAD, RIYAD_BOOKS, sectionsOf } from '@/riyadSalihin'
import { useUnlocks } from '@/store/unlocks'
import { Icon } from '@/components/Icons'
import { Screen, ScreenHeader, ListRow, NumberTile, EmptyState, Stagger } from '@/components/ui'
import { useRowPlace } from '@/components/ContinueCard'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const KEY = 'riyad'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The chapters of one book — each a full باب, one opening a day across the
 *  whole collection, the same rule the hadith book and the names keep. */
export default function RiyadBookScreen() {
  const { book } = useLocalSearchParams<{ book: string }>()
  const router = useRouter()
  const { colors, radius } = useTokens()

  const name = RIYAD_BOOKS[Number(book)]
  const sections = useMemo(() => (name ? sectionsOf(name) : []), [name])

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const unlocked = useUnlocks((s) => s.unlockedCount(KEY, RIYAD.length))

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  return (
    <Screen>
      <ScreenHeader title={name ?? 'كتاب'} subtitle={`${toArabicNum(sections.length)} باب`} />
      <FlatList
        data={sections}
        keyExtractor={(s) => s.section}
        contentContainerStyle={st.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => {
          const globalIndex = RIYAD.indexOf(item)
          const day = globalIndex + 1
          const open = true
          const isToday = day === unlocked
          return (
            <Stagger index={index}>
              <SectionRow
                item={String(globalIndex)}
                title={open ? item.section : `باب ${toArabicNum(index + 1)}`}
                subtitle={open ? undefined : 'يُفتح غدًا'}
                leading={
                  open ? (
                    <NumberTile value={toArabicNum(index + 1)} active={isToday} />
                  ) : (
                    <View
                      style={[
                        st.lockTile,
                        { borderRadius: radius.md, backgroundColor: alpha(colors.primary, 0.06) },
                      ]}
                    >
                      <Icon name="lock" size={14} color={colors.textSecondary} />
                    </View>
                  )
                }
                noChevron={!open}
                style={open ? undefined : st.locked}
                onPress={
                  open
                    ? () =>
                        router.push({
                          pathname: '/riyad/section/[id]',
                          params: { id: String(globalIndex) },
                        } as never)
                    : undefined
                }
              />
            </Stagger>
          )
        }}
        ListEmptyComponent={<EmptyState icon="book" title="تعذّر العثور على هذا الكتاب" />}
      />
    </Screen>
  )
}

/** A chapter's row, with the page it was left at. */
function SectionRow({ item, subtitle, ...row }: React.ComponentProps<typeof ListRow> & { item: string }) {
  return <ListRow {...row} subtitle={useRowPlace(KEY, item, subtitle).subtitle} />
}

const st = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  locked: { opacity: 0.55 },
  lockTile: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
