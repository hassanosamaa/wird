import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { bookById } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks } from '@/store/unlocks'
import { BookDoneCard, useMyBookFinished } from '@/components/BookDoneCard'
import { useDaily } from '@/store/daily'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookText, BookHeading } from '@/components/BookScreen'
import { BookShareAction } from '@/components/BookShare'
import { ExplainButton, ExplainSheet } from '@/components/ExplainSheet'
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

  const marked = useDaily((s) => (s.todayProgress()['mybook'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)
  const finished = useMyBookFinished()
  const [explain, setExplain] = useState<{ title: string; text: string; key: string } | null>(null)
  // Once the book is done, the last chapter is no longer "today's" on the days after.
  const isToday = day === unlocked && (!finished || marked)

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
        right={
          <BookShareAction
            title={chapter.titleAr}
            text={chapter.entries.join('\n')}
            source={`${book.titleAr} · ${book.authorAr}`}
          />
        }
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <BookPaper>
          <View style={s.paperBody}>
            <BookHeading big>{chapter.titleAr}</BookHeading>
            {chapter.entries.flatMap((entry, i) => splitPassages(entry).map((part, j) => (
              <View key={i + '-' + j} style={s.passage}>
                <BookText>{part}</BookText>
                {hasBookExplain(book.id) || hasExplainable(part) ? (
                  <ExplainButton onPress={() => setExplain({ title: chapter.titleAr, text: part, key: `${chapter.chapterId}:${i}:${j}` })} />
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
        {isToday ? (
          <PressableScale onPress={() => toggle('mybook')} haptic="Medium" scaleTo={0.97}>
            <View
              style={[
                s.markBtn,
                {
                  borderRadius: radius.md,
                  backgroundColor: marked ? alpha(colors.success, 0.12) : colors.primary,
                  borderColor: marked ? colors.success : 'transparent',
                  borderWidth: marked ? 1 : 0,
                },
              ]}
            >
              <Icon name="check" size={16} color={marked ? colors.success : colors.textOnPrimary} />
              <Text style={[s.markTxt, { color: marked ? colors.success : colors.textOnPrimary }]}>
                {marked ? 'تمّ تعليمه في وردك' : 'قرأته — علّمه في وردك'}
              </Text>
            </View>
          </PressableScale>
        ) : null}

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
