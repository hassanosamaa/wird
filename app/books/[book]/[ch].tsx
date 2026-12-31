import React from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { bookById } from '@/tazkiyahBooks'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { BookMeta, BookScreen, pageOf, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
import { useChapterBlocks } from '@/reading/chapterBlocks'

/**
 * One chapter of any book, read freely from the library. Nothing is marked
 * here — the wird's own book («كتابي») is where chapters are counted.
 */
function BookChapterContent() {
  const router = useRouter()
  const { book: bookId, ch } = useLocalSearchParams<{ book: string; ch: string }>()
  const book = bookById(String(bookId))
  const index = Number(ch)
  const chapter = book?.chapters[index]
  const text = useChapterBlocks(book?.id ?? null, chapter)

  useNoteReading(book?.titleAr, chapter?.titleAr, `/books/${bookId}/${ch}`)

  if (!book || !chapter) {
    return (
      <BookScreen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const next = book.chapters[index + 1]
  const end = (
    <>
      {next ? (
        <VintageButton
          solid
          icon="arrowLeft"
          label={`الباب التالي: ${next.titleAr}`}
          onPress={() => router.replace(`/books/${bookId}/${index + 1}` as never)}
        />
      ) : null}
      <BookMeta center>الباب {pageOf(index + 1, book.chapters.length)}</BookMeta>
    </>
  )

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'book', source: `${book.titleAr} · ${chapter.titleAr}`, route: `/books/${bookId}/${ch}` }}>
      <BookReader key={`${bookId}/${ch}`} book={book.titleAr} blocks={text && [...text, { node: end }]} />
    </SaveSource>
  )
}

/** Read inside the sepia scope, like every book page. */
export default function BookChapterScreen() {
  return (
    <ThemeScope mode="sepia">
      <BookChapterContent />
    </ThemeScope>
  )
}
