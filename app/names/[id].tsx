import React, { useEffect, useMemo, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { NAMES } from '@/namesOfAllah'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, markCaption, markLabel, sendText } from '@/components/LapStage'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { useExplains } from '@/hooks/useExplains'
import { textBlocks } from '@/reading/pages'

const KEY = 'names'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One of the ninety-nine, with its meaning and what reciting it is said to bring. */
function NameDetailScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()

  const name = NAMES.find((n) => n.id === Number(id))
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, NAMES.length)
  const isToday = name?.id === lap.today
  const [revealed, setRevealed] = useState(false)
  const hidden = isToday && lap.stage === 'recite' && !revealed

  // This Name's own mark: today's is the first one not yet marked.
  const marked = useItemMarked(KEY, name?.id ?? 0, NAMES.length)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  useNoteReading('أسماء الله الحسنى', name ? (hidden ? `الاسم ${toArabicNum(name.id)}` : name.name) : undefined, `/names/${id}`)

  // The plain explanation, read together with the meaning.
  const explains = useExplains('names', [String(id)])
  const text = useMemo(() => {
    if (!name || !explains) return null
    const plain = explains[String(name.id)]
    return [
      ...textBlocks(name.meaningAr, { title: name.name, heading: 'المعنى', source: `${name.transliteration} — ${name.meaningEn}` }),
      ...(plain ? textBlocks(plain, { label: 'ببساطة' }) : []),
      ...(name.virtue ? textBlocks(name.virtue, { heading: 'فضل هذا الاسم' }) : []),
    ]
  }, [name, explains])

  if (!name) {
    return (
      <BookScreen>
        <ScreenHeader title="اسم" />
        <EmptyState icon="sun" title="تعذّر العثور على هذا الاسم" />
      </BookScreen>
    )
  }

  const today = isToday ? <StageBanner lap={lap} /> : null
  const meta = `الاسم ${pageOf(name.id, NAMES.length)}`
  const end = {
    // With today's banner it needs a page of its own.
    height: isToday ? undefined : actionsHeight(meta),
    node: (
      <>
        {today}
        <BookActions
          meta={meta}
          actions={[
            // Only today's own name carries the wird — browsing in from the
            // full list is not the same claim.
            {
              icon: 'check',
              solid: true,
              done: marked,
              caption: isToday ? markCaption(lap.stage) : 'خلّصته',
              label: marked ? 'خلّصته — اضغط لو عايز تشيل العلامة' : isToday ? markLabel(lap.stage, false) : 'خلّصته — علّم عليه',
              onPress: () => toggleItem('names', KEY, name.id, NAMES.length),
            },
            isToday && lap.stage === 'teach' && {
              icon: 'share',
              caption: 'ابعته لحد',
              onPress: () => sendText(`${name.name}\n\n${name.meaningAr}`),
            },
          ]}
        />
      </>
    ),
  }

  const blocks = hidden
    ? [{ node: <>{today}<RevealGate onReveal={() => setRevealed(true)} /></> }]
    : text && [...text, end]

  return <BookReader key={id} book="أسماء الله الحسنى" mark={{ book: KEY, item: String(id) }} blocks={blocks} />
}

/**
 * The page reads its colours inside the reading scope: `useTokens()` at the
 * top of NameDetailScreenContent would otherwise see the app's own theme — white ink in dark
 * mode — while BookScreen paints sepia paper under it.
 */
export default function NameDetailScreen() {
  return (
    <ThemeScope mode="sepia">
      <NameDetailScreenContent />
    </ThemeScope>
  )
}
