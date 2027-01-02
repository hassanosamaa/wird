import React, { useEffect } from 'react'
import { useRouter } from 'expo-router'
import { NAMES } from '@/namesOfAllah'
import { useUnlocks, useLap, useMarks } from '@/store/unlocks'
import { DoneTick } from '@/components/DoneTick'
import { lapTitle } from '@/components/LapStage'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum } from '@/components/CoverPage'
import { ContinueReading, ReadRow, type BookItem } from '@/components/ContinueCard'
import { NAMES_ART } from '@/libraryArt'

const KEY = 'names'
const ITEMS: BookItem[] = NAMES.map((n) => ({ id: String(n.id), title: n.name, route: `/names/${n.id}` }))

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The ninety-nine, one a day from the day this is first opened — each one
 * staying open once it has, the same rule the hadith book keeps.
 */
export default function NamesListScreen() {
  const router = useRouter()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, NAMES.length)
  const marks = useMarks(KEY, NAMES.length)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={NAMES_ART}
      gilt="rows"
      title="أسماء الله الحسنى"
      meta={
        lap.allOpen
          ? `${lapTitle(lap)} · اسم اليوم ${toArabicNum(lap.today)}`
          : `${toArabicNum(NAMES.length)} اسم · اسم اليوم ${toArabicNum(lap.today)}`
      }
      data={NAMES}
      ListHeaderComponent={<ContinueReading book={KEY} items={ITEMS} />}
      keyExtractor={(n) => String(n.id)}
      renderItem={({ item, index }) => {
        const open = true
        const isToday = item.id === lap.today
        return (
          <Stagger index={index}>
            <ReadRow
              book={KEY}
              item={String(item.id)}
              title={open ? item.name : `اسم ${toArabicNum(item.id)}`}
              subtitle={open ? item.transliteration : 'يُفتح غدًا'}
              leading={<GlassNum value={toArabicNum(item.id)} today={isToday} locked={!open} />}
              active={isToday}
              trailing={marks[item.id] != null ? <DoneTick /> : undefined}
              locked={!open}
              onPress={() => router.push(`/names/${item.id}` as never)}
            />
          </Stagger>
        )
      }}
    />
  )
}
