import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap, useMarks } from '@/store/unlocks'
import { lapTitle } from '@/components/LapStage'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum } from '@/components/CoverPage'
import { ContinueReading, ReadRow, type BookItem } from '@/components/ContinueCard'
import { HADITH_ART } from '@/libraryArt'
import { NAWAWI_NOTE, NAWAWI_SERIES, NawawiPlayButton } from '@/components/NawawiAudio'
import { SeriesHeroActions, useSeriesNote } from '@/components/SeriesActions'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

const KEY = 'hadith'
const ITEMS: BookItem[] = HADITHS.map((h) => ({ id: String(h.index), title: h.name, route: `/hadith/${h.index}` }))

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The first clause of a hadith, enough to recognise it by. */
function excerpt(text: string): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  return words.slice(0, 14).join(' ') + (words.length > 14 ? '…' : '')
}

/**
 * The forty-two, as al-Nawawi collected them.
 *
 * One a day from the day this is first opened, each one staying open once it
 * has — a hadith read ahead of its day is a hadith with nothing asked of it
 * yet, and the one thing this list is for is making that wait mean something.
 */
export default function HadithListScreen() {
  const router = useRouter()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, HADITHS.length)
  const marks = useMarks(KEY, HADITHS.length)
  const note = useSeriesNote(NAWAWI_SERIES, NAWAWI_NOTE)
  const { colors } = useTokens()

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={HADITH_ART}
      gilt="rows"
      title="الأربعون النووية"
      meta={
        lap.allOpen
          ? `${lapTitle(lap)} · حديث اليوم ${toArabicNum(lap.today)}`
          : `${toArabicNum(HADITHS.length)} حديث · حديث اليوم ${toArabicNum(lap.today)}`
      }
      note={note}
      right={<SeriesHeroActions series={NAWAWI_SERIES} />}
      data={HADITHS}
      ListHeaderComponent={<ContinueReading book={KEY} items={ITEMS} />}
      keyExtractor={(h) => String(h.index)}
      renderItem={({ item, index }) => {
        const open = true
        const isToday = item.index === lap.today
        return (
          <Stagger index={index}>
            <ReadRow
              book={KEY}
              item={String(item.index)}
              title={open ? item.name : `الحديث ${toArabicNum(item.index)}`}
              subtitle={open ? excerpt(item.text) : 'يُفتح غدًا'}
              leading={
                <View>
                  <GlassNum value={toArabicNum(item.index)} today={isToday} locked={!open} />
                  {/* Read: a small ✓ on the number's corner, not a second button at the end. */}
                  {marks[item.index] != null ? (
                    <View
                      style={[s.done, { backgroundColor: colors.success, borderColor: colors.surfaceSolid }]}
                      accessible
                      accessibilityLabel="مقروء"
                    >
                      <Icon name="check" size={10} color={colors.textOnPrimary} />
                    </View>
                  ) : null}
                </View>
              }
              active={isToday}
              trailing={<NawawiPlayButton hadith={item.index} />}
              locked={!open}
              onPress={() => router.push(`/hadith/${item.index}` as never)}
            />
          </Stagger>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  done: {
    position: 'absolute', bottom: -3, end: -3, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
})
