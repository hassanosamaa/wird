import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { bookById } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks } from '@/store/unlocks'
import { BookDoneCard, useMyBookFinished } from '@/components/BookDoneCard'
import { EmptyState, HeaderAction, Stagger } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { CoverListPage, GlassNum, GlassRow, READING_COVER } from '@/components/CoverPage'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The chapters of whichever one book the reader chose in Settings — one a
 * day from the day this is first opened, the same rule the hadith book, the
 * names and Riyad as-Salihin keep, just over a book of the reader's own
 * choosing instead of one fixed in advance.
 */
export default function MyBookScreen() {
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const bookId = useMyBook((s) => s.bookId)
  const book = bookId ? bookById(bookId) : null

  const key = bookId ? `mybook:${bookId}` : 'mybook'
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const unlocked = useUnlocks((s) => s.unlockedCount(key, book?.chapters.length ?? 1))
  const finished = useMyBookFinished()

  useEffect(() => {
    if (book) ensureStarted(key)
  }, [book, key, ensureStarted])

  const pick = () => router.push('/mybook/pick' as never)

  if (!book) {
    return (
      <CoverListPage
        cover={READING_COVER}
        title="كتابي"
        meta="كتاب تختاره، وباب منه كل يوم"
        data={[] as number[]}
        renderItem={() => null}
        ListHeaderComponent={
          <View style={s.empty}>
            <EmptyState
              icon="book"
              title="لم تختر كتابًا بعد"
              hint="اختر كتابًا لتبدأ وردًا فيه، بابًا كل يوم."
            />
            <PressableScale onPress={pick} haptic="Medium" scaleTo={0.97}>
              <View
                style={[
                  s.pickBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.md, ...shadows.primary },
                ]}
              >
                <Text style={[s.pickBtnTxt, { color: colors.textOnPrimary }]}>اختر كتابًا</Text>
              </View>
            </PressableScale>
          </View>
        }
      />
    )
  }

  return (
    <CoverListPage
      cover={READING_COVER}
      title={book.titleAr}
      meta={`${book.authorAr} · ${toArabicNum(book.chapters.length)} باب`}
      right={<HeaderAction icon="edit" onPress={pick} />}
      data={book.chapters}
      keyExtractor={(c) => String(c.chapterId)}
      ListHeaderComponent={
        finished ? <View style={s.done}><BookDoneCard title={book.titleAr} /></View> : <View style={s.gap} />
      }
      renderItem={({ item, index }) => {
        const day = index + 1
        const open = true
        const isToday = day === unlocked
        return (
          <Stagger index={index}>
            <GlassRow
              title={open ? item.titleAr : `الباب ${toArabicNum(day)}`}
              subtitle={open ? undefined : 'يُفتح غدًا'}
              titleLines={2}
              leading={<GlassNum value={toArabicNum(day)} today={isToday} locked={!open} />}
              active={isToday}
              locked={!open}
              onPress={() => router.push(`/mybook/chapter/${index}` as never)}
            />
          </Stagger>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  gap: { height: 12 },
  done: { paddingTop: 12, paddingBottom: 14 },
  empty: { gap: 14, paddingTop: 8 },
  pickBtn: { paddingVertical: 15, alignItems: 'center' },
  pickBtnTxt: { fontSize: 15, fontWeight: '800' },
})
