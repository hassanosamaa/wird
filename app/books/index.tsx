import React from 'react'
import { useRouter } from 'expo-router'
import { TAZKIYAH_BOOKS, type TazkiyahBook } from '@/tazkiyahBooks'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { libraryBookKey, useLastPlace } from '@/store/readingPlace'
import { useSeesNews } from '@/store/news'
import { BOOKS_ART } from '@/libraryArt'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Every book in the app, to read freely. Not «كتابي»: that one is the book
 * chosen for the wird, a chapter a day; here any book opens on any chapter
 * and nothing is counted.
 */
export default function BooksScreen() {
  useSeesNews('books')
  const router = useRouter()
  return (
    <CoverListPage
      cover={BOOKS_ART}
      gilt="rows"
      title="الكتب"
      meta={`${toArabicNum(TAZKIYAH_BOOKS.length)} كتابًا · اقرا أي باب في أي وقت`}
      data={TAZKIYAH_BOOKS}
      keyExtractor={(b) => b.id}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <BookRow book={item} index={index} onPress={() => router.push(`/books/${item.id}` as never)} />
        </Stagger>
      )}
    />
  )
}

/** A book, and the chapter it was left at once it has been opened. */
function BookRow({ book, index, onPress }: { book: TazkiyahBook; index: number; onPress: () => void }) {
  const last = useLastPlace(libraryBookKey(book.id))
  const count = toArabicNum(book.chapters.length)
  return (
    <GlassRow
      title={book.titleAr}
      subtitle={`${book.authorAr} · ${last ? `وصلت للباب ${toArabicNum(Number(last.item) + 1)} من ${count}` : `${count} باب`}`}
      leading={<GlassNum value={toArabicNum(index + 1)} />}
      onPress={onPress}
    />
  )
}
