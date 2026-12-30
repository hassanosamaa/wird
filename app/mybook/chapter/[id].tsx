import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { bookById, explainKeyOf } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { BookDoneCard, useMyBookFinished } from '@/components/BookDoneCard'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookText, BookHeading, pageOf, BookMeta, VintageButton } from '@/components/BookScreen'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { ExplainButton, ExplainSheet, EXPLAIN_ON, InlineExplain } from '@/components/ExplainSheet'
import { hasExplainable, splitPassages } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One chapter of the reader's own chosen book — one a day, like the rest
 *  of the drip-fed books. */
function MyBookChapterScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, radius } = useTokens()

  const bookId = useMyBook((s) => s.bookId)
  const book = bookId ? bookById(bookId) : null
  const chapter = book?.chapters[Number(id)]
  const day = Number(id) + 1

  const key = bookId ? `mybook:${bookId}` : 'mybook'
  const unlocked = useUnlocks((s) => s.unlockedCount(key, book?.chapters.length ?? 1))

  // This chapter's own mark: today's is the first chapter not yet marked.
  const marked = useItemMarked(key, day, book?.chapters.length ?? 1)
  const finished = useMyBookFinished()
  const [explain, setExplain] = useState<{ title: string; text: string; key: string } | null>(null)
  /** Whether this book's plain explanations ship with the app (Bidayat today). */
  const written = !!book && hasBookExplain(book.id)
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

  return (
    <BookScreen>
      <ScreenHeader
        title={chapter.titleAr}
        subtitle={isToday ? `${book.titleAr} · باب اليوم` : book.titleAr}
        right={<ReadingPrefsAction />}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <BookPaper page={pageOf(day, book.chapters.length)}>
          <View style={s.paperBody}>
            <BookHeading big>{chapter.titleAr}</BookHeading>
            {/* A book whose explanations are written is cut the way they were
                written, each part with its plain explanation right under it. */}
            {chapter.entries.flatMap((entry, i) => (EXPLAIN_ON || written ? splitPassages(entry) : [entry]).map((part, j) => (
              <View key={i + '-' + j} style={s.passage}>
                <BookText>{part}</BookText>
                {written ? (
                  <InlineExplain always book={book.id} explainKey={explainKeyOf(chapter, i, j)} />
                ) : hasBookExplain(book.id) || hasExplainable(part) ? (
                  <ExplainButton onPress={() => setExplain({ title: chapter.titleAr, text: part, key: explainKeyOf(chapter, i, j) })} />
                ) : null}
              </View>
            )))}
          </View>
        </BookPaper>

        <ExplainSheet
          visible={explain != null}
          onClose={() => setExplain(null)}
          title={explain?.title ?? ''}
          text={explain?.text}
          simple={explain ? { book: book.id, key: explain.key } : undefined}
        />

        {/* Only today's own chapter carries the wird — reading one found
            through the full book is not the same claim. */}
        {/* Every chapter can be marked; marking one ticks the day's wird. */}
        <VintageButton
          solid={isToday || !marked}
          done={marked}
          icon="check"
          onPress={() => toggleItem('mybook', key, day, book.chapters.length)}
          label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : isToday ? 'قرأته — علّمه في وردك' : 'خلّصته — علّم عليه'}
        />

        {finished ? <BookDoneCard title={book.titleAr} /> : null}
      </ScrollView>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  passage: { gap: 2, marginBottom: 10 },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  markTxt: { fontSize: 14, fontWeight: '700' },
})

/**
 * The page reads its colours inside the reading scope: `useTokens()` at the
 * top of MyBookChapterScreenContent would otherwise see the app's own theme — white ink in dark
 * mode — while BookScreen paints sepia paper under it.
 */
export default function MyBookChapterScreen() {
  return (
    <ThemeScope mode="sepia">
      <MyBookChapterScreenContent />
    </ThemeScope>
  )
}
