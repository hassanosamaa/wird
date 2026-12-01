import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { DoneTick } from '@/components/DoneTick'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'

const SEERAH_COVER = require('../../assets/seerah.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The seerah's chapters, in the cover look of the other reading lists. All
 * of them open, read in any order: there is no chapter of the day. The
 * reader marks each one done on its page, and a ✓ shows it here.
 */
export default function SeerahScreen() {
  const router = useRouter()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SEERAH_KEY, SEERAH.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={SEERAH_COVER}
      title={SEERAH_TITLE}
      meta={done
        ? `${toArabicNum(SEERAH.length)} باب · خلّصت ${toArabicNum(done)}`
        : `${toArabicNum(SEERAH.length)} باب · اقرا اللي تحبه وعلّم عليه`}
      data={SEERAH}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const day = index + 1
        const subs = item.sections.filter((x) => x.title).map((x) => x.title)
        return (
          <Stagger index={index}>
            <GlassRow
              title={item.title}
              subtitle={subs.length ? subs.slice(0, 3).join(' · ') : undefined}
              leading={<GlassNum value={toArabicNum(day)} />}
              trailing={marks[day] != null ? <DoneTick /> : undefined}
              onPress={() => router.push(`/seerah/${index}` as never)}
            />
          </Stagger>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
})
