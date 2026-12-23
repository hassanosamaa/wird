import React from 'react'
import { useRouter } from 'expo-router'
import { SCIENCE_BOOKS, SCIENCES_ART, SCIENCES_TITLE, toArabicNum } from '@/sciences'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'

/**
 * «علوم شرعية»: the books of the sciences — العقيدة first, الفقه and الأصول
 * to follow. Each opens on its own home.
 */
export default function SciencesScreen() {
  const router = useRouter()
  return (
    <CoverListPage
      cover={SCIENCES_ART}
      title={SCIENCES_TITLE}
      meta={SCIENCE_BOOKS.map((b) => b.science).join(' · ')}
      data={SCIENCE_BOOKS}
      keyExtractor={(b) => b.id}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.title}
            subtitle={`${item.subtitle} · ${toArabicNum(item.chapters)} بابًا`}
            leading={<GlassNum value={toArabicNum(index + 1)} />}
            onPress={() => router.push(`/sciences/${item.id}` as never)}
          />
        </Stagger>
      )}
    />
  )
}
