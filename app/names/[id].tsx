import React, { useEffect, useMemo, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { NAMES } from '@/namesOfAllah'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { BookMeta, BookScreen, pageOf, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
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
  const end = (
    <>
      {today}
      {isToday && lap.stage === 'teach' ? (
        <ShareButton message={`${name.name}\n\n${name.meaningAr}`} />
      ) : null}

      {/* Only today's own name carries the wird — browsing in from the
          full list is not the same claim. */}
      <VintageButton
        solid={isToday || !marked}
        done={marked}
        icon="check"
        onPress={() => toggleItem('names', KEY, name.id, NAMES.length)}
        label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : isToday ? markLabel(lap.stage, false) : 'خلّصته — علّم عليه'}
      />

      <BookMeta center>الاسم {pageOf(name.id, NAMES.length)}</BookMeta>
    </>
  )

  const blocks = hidden
    ? [{ node: <>{today}<RevealGate onReveal={() => setRevealed(true)} /></> }]
    : text && [...text, { node: end }]

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'book', source: `أسماء الله الحسنى · ${name.name}`, route: `/names/${id}` }}>
      <BookReader key={id} book="أسماء الله الحسنى" blocks={blocks} />
    </SaveSource>
  )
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
