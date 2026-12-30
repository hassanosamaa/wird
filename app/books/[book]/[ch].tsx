import React, { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { bookById, explainKeyOf } from '@/tazkiyahBooks'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { BookScreen, BookPaper, BookText, BookHeading, pageOf, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { ExplainButton, ExplainSheet, EXPLAIN_ON, InlineExplain } from '@/components/ExplainSheet'
import { hasExplainable, splitPassages } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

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
  const [explain, setExplain] = useState<{ title: string; text: string; key: string } | null>(null)
  const written = !!book && hasBookExplain(book.id)

  useNoteReading(book?.titleAr, chapter?.titleAr, `/books/${bookId}/${ch}`)

  if (!book || !chapter) {
    return (
      <BookScreen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const hasNext = index + 1 < book.chapters.length

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'book', source: `${book.titleAr} · ${chapter.titleAr}`, route: `/books/${bookId}/${ch}` }}>
      <ScreenHeader title={chapter.titleAr} subtitle={book.titleAr} right={<ReadingPrefsAction />} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <BookPaper page={pageOf(index + 1, book.chapters.length)}>
          <View style={s.paperBody}>
            <BookHeading big>{chapter.titleAr}</BookHeading>
            {chapter.entries.flatMap((entry, i) => (EXPLAIN_ON || written ? splitPassages(entry) : [entry]).map((part, j) => (
              <View key={i + '-' + j} style={s.passage}>
                <BookText>{part}</BookText>
                {written ? (
                  <InlineExplain always book={book.id} explainKey={explainKeyOf(chapter, i, j)} />
                ) : hasExplainable(part) ? (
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

        {hasNext ? (
          <VintageButton
            solid
            icon="arrow"
            label={`الباب التالي: ${book.chapters[index + 1].titleAr}`}
            onPress={() => router.replace(`/books/${bookId}/${index + 1}` as never)}
          />
        ) : null}
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  passage: { gap: 2, marginBottom: 10 },
})

/** Read inside the sepia scope, like every book page. */
export default function BookChapterScreen() {
  return (
    <ThemeScope mode="sepia">
      <BookChapterContent />
    </ThemeScope>
  )
}
