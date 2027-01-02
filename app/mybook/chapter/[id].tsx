import React from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { libraryBookKey } from '@/store/readingPlace'
import { bookById } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { BookDoneCard, useMyBookFinished } from '@/components/BookDoneCard'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { useChapterBlocks } from '@/reading/chapterBlocks'

/** One chapter of the reader's own chosen book — one a day, like the rest
 *  of the drip-fed books. */
function MyBookChapterScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()

  const bookId = useMyBook((s) => s.bookId)
  const book = bookId ? bookById(bookId) : null
  const chapter = book?.chapters[Number(id)]
  const day = Number(id) + 1

  const key = bookId ? `mybook:${bookId}` : 'mybook'
  const unlocked = useUnlocks((s) => s.unlockedCount(key, book?.chapters.length ?? 1))

  // This chapter's own mark: today's is the first chapter not yet marked.
  const marked = useItemMarked(key, day, book?.chapters.length ?? 1)
  const finished = useMyBookFinished()
  const text = useChapterBlocks(book?.id ?? null, chapter)
  // Once the book is done there is no chapter of the day.
  const isToday = day === unlocked && !finished

  useNoteReading(book?.titleAr, chapter?.titleAr, `/mybook/chapter/${id}`)

  if (!book || !chapter) {
    return (
      <BookScreen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const meta = `${isToday ? 'باب اليوم · ' : ''}الباب ${pageOf(day, book.chapters.length)}`
  const end = {
    // The card for a finished book needs a page.
    height: finished ? undefined : actionsHeight(meta),
    node: (
      <>
        {finished ? <BookDoneCard title={book.titleAr} /> : null}
        {/* Every chapter can be marked; marking one ticks the day's wird. */}
        <BookActions
          meta={meta}
          actions={[{
            icon: 'check',
            solid: true,
            done: marked,
            caption: isToday ? 'قرأته' : 'خلّصته',
            label: marked ? 'خلّصته — اضغط لو عايز تشيل العلامة' : isToday ? 'قرأته — علّمه في وردك' : 'خلّصته — علّم عليه',
            onPress: () => toggleItem('mybook', key, day, book.chapters.length),
          }]}
        />
      </>
    ),
  }

  return <BookReader key={`${bookId}/${id}`} book={book.titleAr} mark={{ book: libraryBookKey(book.id), item: String(id) }} blocks={text && [...text, end]} />
}

/**
 * The page reads its colours inside the reading scope: `useTokens()` inside
 * would otherwise see the app's own theme — white ink in dark mode — while
 * the paper under it is sepia.
 */
export default function MyBookChapterScreen() {
  return (
    <ThemeScope mode="sepia">
      <MyBookChapterScreenContent />
    </ThemeScope>
  )
}
