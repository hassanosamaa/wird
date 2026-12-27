import React from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { bookById } from '@/tazkiyahBooks'
import { EmptyState, Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { BOOKS_ART } from '@/libraryArt'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One book's chapters, all of them open. */
export default function BookChaptersScreen() {
  const router = useRouter()
  const { book: bookId } = useLocalSearchParams<{ book: string }>()
  const book = bookById(String(bookId))

  return (
    <CoverListPage
      cover={BOOKS_ART}
      gilt="rows"
      title={book?.titleAr ?? 'كتاب'}
      meta={book ? `${book.authorAr} · ${toArabicNum(book.chapters.length)} باب` : ''}
      data={book?.chapters ?? []}
      keyExtractor={(c) => String(c.chapterId)}
      ListEmptyComponent={<EmptyState icon="book" title="تعذّر العثور على هذا الكتاب" />}
      renderItem={({ item, index }) => (
        <Stagger index={Math.min(index, 12)}>
          <GlassRow
            title={item.titleAr}
            leading={<GlassNum value={toArabicNum(index + 1)} />}
            onPress={() => router.push(`/books/${bookId}/${index}` as never)}
          />
        </Stagger>
      )}
    />
  )
}
