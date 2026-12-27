import React from 'react'
import { useRouter } from 'expo-router'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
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
          <GlassRow
            title={item.titleAr}
            subtitle={`${item.authorAr} · ${toArabicNum(item.chapters.length)} باب`}
            leading={<GlassNum value={toArabicNum(index + 1)} />}
            onPress={() => router.push(`/books/${item.id}` as never)}
          />
        </Stagger>
      )}
    />
  )
}
