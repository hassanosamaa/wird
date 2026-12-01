import React from 'react'
import { useRouter } from 'expo-router'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks, bookFinished } from '@/store/unlocks'
import { Icon } from '@/components/Icons'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { BOOKS_ART } from '@/libraryArt'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Twelve books, and one reader's choice of which to work through — a
 * different book is a fresh start, not a continuation, so picking one here
 * is a real decision rather than a quick browse.
 */
export default function MyBookPickScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const bookId = useMyBook((s) => s.bookId)
  const setBook = useMyBook((s) => s.setBook)

  const choose = (id: string) => {
    // A book already read to its end starts again from its first chapter.
    const book = TAZKIYAH_BOOKS.find((b) => b.id === id)
    const { startDay, restart } = useUnlocks.getState()
    const key = `mybook:${id}`
    if (book && bookFinished(startDay[key], book.chapters.length, false)) restart(key)
    setBook(id)
    router.back()
  }

  return (
    <CoverListPage
      cover={BOOKS_ART}
      title="اختر كتابك"
      meta={`${toArabicNum(TAZKIYAH_BOOKS.length)} كتابًا · باب واحد يوميًا، بترتيب الكتاب`}
      data={TAZKIYAH_BOOKS}
      keyExtractor={(b) => b.id}
      extraData={bookId}
      renderItem={({ item, index }) => {
        const active = bookId === item.id
        return (
          <Stagger index={index}>
            <GlassRow
              title={item.titleAr}
              subtitle={`${item.authorAr} · ${toArabicNum(item.chapters.length)} باب`}
              leading={<GlassNum value={toArabicNum(index + 1)} today={active} />}
              active={active}
              trailing={active ? <Icon name="check" size={18} color={colors.primary} /> : undefined}
              onPress={() => choose(item.id)}
            />
          </Stagger>
        )
      }}
    />
  )
}
