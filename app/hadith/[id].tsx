import React, { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { usePlace } from '@/store/readingPlace'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, markCaption, markLabel, sendText } from '@/components/LapStage'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { actionsHeight, BookActions, BookHeading, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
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
  const [asked, setFull] = useState<boolean | null>(null)
  const place = usePlace(KEY, String(id))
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

  // Left off inside the commentary: it opens with it, until it is folded by hand.
  const leftInside = asked == null && (place?.block ?? 0) > text.length
  const full = asked ?? leftInside
  // Kept open from then on, though the reader turns back to the hadith itself.
  useEffect(() => { if (leftInside) setFull(true) }, [leftInside])

  if (!hadith) {
    return (
      <BookScreen>
        <ScreenHeader title="حديث" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الحديث" />
      </BookScreen>
    )
  }

  const today = isToday ? <StageBanner lap={lap} /> : null
  const meta = `الحديث ${pageOf(hadith.index, HADITHS.length)}`
  const end = {
    // With today's banner or a recording it needs a page of its own.
    height: isToday || audio.length ? undefined : actionsHeight(meta),
    node: (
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
        <BookActions
          meta={meta}
          actions={[
            // Only today's own hadith carries the wird — reading one found
            // through the full list is not the same claim.
            {
              icon: 'check',
              solid: true,
              done: marked,
              caption: isToday ? markCaption(lap.stage) : 'خلّصته',
              label: marked ? 'خلّصته — اضغط لو عايز تشيل العلامة' : isToday ? markLabel(lap.stage, false) : 'خلّصته — علّم عليه',
              onPress: () => toggleItem('hadith', KEY, hadith.index, HADITHS.length),
            },
            !!hadith.description && {
              icon: full ? 'x' : 'book',
              caption: full ? 'اقفل الشرح' : 'الشرح الكامل',
              label: full ? 'اقفل الشرح الكامل' : 'اقرا الشرح الكامل',
              onPress: () => setFull(!full),
            },
            isToday && lap.stage === 'teach' && {
              icon: 'share',
              caption: 'ابعته لحد',
              onPress: () => sendText(`${hadith.title}\n\n${hadith.text}`),
            },
          ]}
        />
      </>
    ),
  }

  // The long commentary follows the closing page, once asked for.
  const blocks = hidden
    ? [{ node: <>{today}<RevealGate onReveal={() => setRevealed(true)} /></> }]
    : [...text, end, ...(full ? commentary : [])]

  return <BookReader key={id} book="الأربعون النووية" mark={{ book: KEY, item: String(id) }} blocks={blocks} turnTo={full ? text.length + 1 : null} />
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
