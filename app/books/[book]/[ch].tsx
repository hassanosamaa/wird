import React from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { libraryBookKey } from '@/store/readingPlace'
import { bookById } from '@/tazkiyahBooks'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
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
  const meta = `الباب ${pageOf(index + 1, book.chapters.length)}`
  const end = {
    height: actionsHeight(meta),
    node: (
      <BookActions
        meta={meta}
        actions={[
          !!next && {
            icon: 'arrowLeft',
            solid: true,
            caption: 'الباب التالي',
            label: `الباب التالي: ${next.titleAr}`,
            onPress: () => router.replace(`/books/${bookId}/${index + 1}` as never),
          },
        ]}
      />
    ),
  }

  return <BookReader key={`${bookId}/${ch}`} book={book.titleAr} mark={{ book: libraryBookKey(book.id), item: String(ch) }} blocks={text && [...text, end]} />
}

/** Read inside the sepia scope, like every book page. */
export default function BookChapterScreen() {
  return (
    <ThemeScope mode="sepia">
      <BookChapterContent />
    </ThemeScope>
  )
}
