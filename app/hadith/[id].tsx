import React, { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { BookHeading, BookMeta, BookScreen, pageOf, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
import { AudioRow } from '@/components/AudioRow'
import { nawawiAudioOf } from '@/nawawiAudio'
import { textBlocks } from '@/reading/pages'

const KEY = 'hadith'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One hadith: its meaning in short and how to live by it, the long commentary folded after them. */
function HadithDetailScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()

  const hadith = HADITHS.find((h) => h.index === Number(id))
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, HADITHS.length)
  const isToday = hadith?.index === lap.today
  const [revealed, setRevealed] = useState(false)
  /** The long commentary, folded until asked for. */
  const [full, setFull] = useState(false)
  const audio = nawawiAudioOf(hadith?.index ?? 0)
  const hidden = isToday && lap.stage === 'recite' && !revealed

  // This hadith's own mark: today's is the first one not yet marked, so it
  // waits until it is done, and several can be marked in a day.
  const marked = useItemMarked(KEY, hadith?.index ?? 0, HADITHS.length)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  useNoteReading('الأربعون النووية', hadith ? (hidden ? `الحديث ${toArabicNum(hadith.index)}` : hadith.title) : undefined, `/hadith/${id}`)

  const text = useMemo(() => {
    if (!hadith) return []
    const life = hadith.life
    return [
      ...textBlocks(hadith.text, { title: hadith.name }),
      ...(life
        ? [
            ...textBlocks(life.simple, { label: 'ببساطة' }),
            ...textBlocks(life.life.map((t) => `– ${t}`).join('\n'), { heading: 'إزاي أستفيد بيه في حياتي؟' }),
            ...textBlocks(life.today, { label: 'جرّب النهارده' }),
          ]
        : []),
    ]
  }, [hadith])
  const commentary = useMemo(
    () => textBlocks((hadith?.description ?? '').replace(/^شرح وفوائد الحديث\s*/, ''), { heading: 'شرح وفوائد الحديث' }),
    [hadith],
  )

  if (!hadith) {
    return (
      <BookScreen>
        <ScreenHeader title="حديث" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الحديث" />
      </BookScreen>
    )
  }

  const today = isToday ? <StageBanner lap={lap} /> : null
  const end = (
    <>
      {today}
      {/* Its spoken explanation. The queue is this hadith's own parts, so
          the player does not run on into one nobody asked for. */}
      {audio.length > 0 ? (
        <View style={s.audio}>
          <BookHeading>اسمع الشرح</BookHeading>
          {audio.map((it) => <AudioRow key={it.slug} item={it} queue={audio} />)}
        </View>
      ) : null}

      {hadith.description ? (
        <VintageButton
          icon={full ? 'x' : 'book'}
          onPress={() => setFull((f) => !f)}
          label={full ? 'اقفل الشرح الكامل' : 'اقرا الشرح الكامل'}
        />
      ) : null}

      {isToday && lap.stage === 'teach' ? (
        <ShareButton message={`${hadith.title}\n\n${hadith.text}`} />
      ) : null}

      {/* Only today's own hadith carries the wird — reading one found
          through the full list is not the same claim. */}
      <VintageButton
        solid={isToday || !marked}
        done={marked}
        icon="check"
        onPress={() => toggleItem('hadith', KEY, hadith.index, HADITHS.length)}
        label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : isToday ? markLabel(lap.stage, false) : 'خلّصته — علّم عليه'}
      />

      <BookMeta center>الحديث {pageOf(hadith.index, HADITHS.length)}</BookMeta>
    </>
  )

  // The long commentary follows the closing page, once asked for.
  const blocks = hidden
    ? [{ node: <>{today}<RevealGate onReveal={() => setRevealed(true)} /></> }]
    : [...text, { node: end }, ...(full ? commentary : [])]

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'hadith', source: `الأربعون النووية · ${hadith.title}`, route: `/hadith/${id}` }}>
      <BookReader key={id} book="الأربعون النووية" blocks={blocks} turnTo={full ? text.length + 1 : null} />
    </SaveSource>
  )
}

const s = StyleSheet.create({
  audio: { gap: 8 },
})

/**
 * The page reads its colours inside the reading scope: `useTokens()` at the
 * top of HadithDetailScreenContent would otherwise see the app's own theme — white ink in dark
 * mode — while BookScreen paints sepia paper under it.
 */
export default function HadithDetailScreen() {
  return (
    <ThemeScope mode="sepia">
      <HadithDetailScreenContent />
    </ThemeScope>
  )
}
