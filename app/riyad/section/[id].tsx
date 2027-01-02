import React, { useEffect, useMemo } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { RIYAD } from '@/riyadSalihin'
import { useUnlocks } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { useExplainedBlocks } from '@/reading/chapterBlocks'
import { splitPassages } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

const KEY = 'riyad'
/** The id its explanations ship under. */
const BOOK = 'riyad_al_salihin'

/** One chapter of Riyad as-Salihin, whole — its opening verses and every
 *  hadith al-Nawawi gathered under it. One a day, like the rest of the
 *  drip-fed books. */
function RiyadSectionScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()

  const section = RIYAD[Number(id)]
  const day = Number(id) + 1
  const written = hasBookExplain(BOOK)

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const unlocked = useUnlocks((s) => s.unlockedCount(KEY, RIYAD.length))
  const isToday = day === unlocked

  const marked = useDaily((s) => (s.todayProgress()['riyad'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  const parts = useMemo(
    () => (section ? splitPassages(section.content).map((text, i) => ({ key: `${day}:0:${i}`, text })) : []),
    [section, day],
  )
  const text = useExplainedBlocks(written ? BOOK : null, section?.section ?? '', parts)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  useNoteReading('رياض الصالحين', section?.section, `/riyad/section/${id}`)

  if (!section) {
    return (
      <BookScreen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const meta = `${section.book} · ${isToday ? 'باب اليوم · ' : ''}الباب ${pageOf(day, RIYAD.length)}`
  const end = {
    height: actionsHeight(meta),
    node: (
      <BookActions
        meta={meta}
        actions={[
          // Only today's own chapter carries the wird — reading one found
          // through the full book is not the same claim.
          isToday && {
            icon: 'check',
            solid: true,
            done: marked,
            caption: 'قرأته',
            label: marked ? 'تمّ تعليمه في وردك' : 'قرأته — علّمه في وردك',
            onPress: () => toggle('riyad'),
          },
        ]}
      />
    ),
  }

  return <BookReader key={id} book="رياض الصالحين" mark={{ book: KEY, item: String(id) }} blocks={text && [...text, end]} />
}

/**
 * The page reads its colours inside the reading scope: `useTokens()` inside
 * would otherwise see the app's own theme — white ink in dark mode — while
 * the paper under it is sepia.
 */
export default function RiyadSectionScreen() {
  return (
    <ThemeScope mode="sepia">
      <RiyadSectionScreenContent />
    </ThemeScope>
  )
}
