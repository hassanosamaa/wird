import React from 'react'
import { FlatList, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { RIYAD, RIYAD_BOOKS, sectionsOf } from '@/riyadSalihin'
import { ScreenHeader, ListRow, NumberTile, Stagger } from '@/components/ui'
import { BookScreen } from '@/components/BookScreen'
import { ContinueReading, type BookItem } from '@/components/ContinueCard'

const ITEMS: BookItem[] = RIYAD.map((x, i) => ({ id: String(i), title: x.section, route: `/riyad/section/${i}` }))

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The fourteen books of Riyad as-Salihin, each opening on its own chapters. */
export default function RiyadBooksScreen() {
  const router = useRouter()

  return (
    <BookScreen>
      <ScreenHeader title="رياض الصالحين" subtitle={`${toArabicNum(RIYAD_BOOKS.length)} كتابًا`} />
      <FlatList
        data={RIYAD_BOOKS}
        ListHeaderComponent={<ContinueReading book="riyad" items={ITEMS} />}
        keyExtractor={(b, i) => `${i}-${b}`}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <Stagger index={index}>
            <ListRow
              title={item}
              subtitle={`${toArabicNum(sectionsOf(item).length)} باب`}
              leading={<NumberTile value={toArabicNum(index + 1)} />}
              onPress={() =>
                router.push({
                  pathname: '/riyad/[book]',
                  params: { book: String(index) },
                } as never)
              }
            />
          </Stagger>
        )}
      />
    </BookScreen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
})
