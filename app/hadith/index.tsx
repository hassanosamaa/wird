import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap, useMarks } from '@/store/unlocks'
import { DoneTick } from '@/components/DoneTick'
import { lapTitle } from '@/components/LapStage'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { HADITH_ART } from '@/libraryArt'
import { NawawiAudioCard, NawawiPlayButton } from '@/components/NawawiAudio'

const KEY = 'hadith'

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

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={HADITH_ART}
      title="الأربعون النووية"
      meta={
        lap.allOpen
          ? `${lapTitle(lap)} · حديث اليوم ${toArabicNum(lap.today)}`
          : `${toArabicNum(HADITHS.length)} حديث · حديث اليوم ${toArabicNum(lap.today)}`
      }
      ListHeaderComponent={<NawawiAudioCard />}
      data={HADITHS}
      keyExtractor={(h) => String(h.index)}
      renderItem={({ item, index }) => {
        const open = true
        const isToday = item.index === lap.today
        return (
          <Stagger index={index}>
            <GlassRow
              title={open ? item.title : `الحديث ${toArabicNum(item.index)}`}
              subtitle={open ? excerpt(item.text) : 'يُفتح غدًا'}
              leading={<GlassNum value={toArabicNum(item.index)} today={isToday} locked={!open} />}
              active={isToday}
              trailing={
                <View style={s.trailing}>
                  {marks[item.index] != null ? <DoneTick /> : null}
                  <NawawiPlayButton hadith={item.index} />
                </View>
              }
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
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
