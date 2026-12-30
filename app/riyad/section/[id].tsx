import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { RIYAD } from '@/riyadSalihin'
import { useUnlocks } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookText, BookHeading, pageOf, BookMeta, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { ExplainButton, ExplainSheet, EXPLAIN_ON, InlineExplain } from '@/components/ExplainSheet'
import { hasExplainable, splitPassages } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

const KEY = 'riyad'
/** The id its explanations ship under. */
const BOOK = 'riyad_al_salihin'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One chapter of Riyad as-Salihin, whole — its opening verses and every
 *  hadith al-Nawawi gathered under it. One a day, like the rest of the
 *  drip-fed books. */
function RiyadSectionScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, radius } = useTokens()

  const section = RIYAD[Number(id)]
  const day = Number(id) + 1
  const written = hasBookExplain(BOOK)

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const unlocked = useUnlocks((s) => s.unlockedCount(KEY, RIYAD.length))
  const isToday = day === unlocked

  const marked = useDaily((s) => (s.todayProgress()['riyad'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)
  const [explain, setExplain] = useState<{ title: string; text: string; key: string } | null>(null)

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

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'hadith', source: `${section.book} · ${section.section}`, route: `/riyad/section/${id}` }}>
      <ScreenHeader
        title={section.section}
        subtitle={isToday ? `${section.book} · باب اليوم` : section.book}
        right={<ReadingPrefsAction />}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <BookPaper page={pageOf(day, RIYAD.length)}>
          <View style={s.paperBody}>
            <BookHeading big>{section.section}</BookHeading>
            {(EXPLAIN_ON || written ? splitPassages(section.content) : [section.content]).map((part, i) => (
              <View key={i} style={s.passage}>
                <BookText>{part}</BookText>
                {/* Under every passage once the book's explanations ship;
                    before that, a button on those quoting a verse. */}
                {written ? (
                  <InlineExplain always book={BOOK} explainKey={`${day}:0:${i}`} />
                ) : hasExplainable(part) ? (
                  <ExplainButton onPress={() => setExplain({ title: section.section, text: part, key: `${day}:0:${i}` })} />
                ) : null}
              </View>
            ))}
          </View>
        </BookPaper>

        <ExplainSheet
          visible={explain != null}
          onClose={() => setExplain(null)}
          title={explain?.title ?? ''}
          text={explain?.text}
          simple={explain ? { book: BOOK, key: explain.key } : undefined}
        />

        {/* Only today's own chapter carries the wird — reading one found
            through the full book is not the same claim. */}
        {isToday ? (
          <VintageButton solid done={marked} icon="check" onPress={() => toggle('riyad')} label={marked ? 'تمّ تعليمه في وردك' : 'قرأته — علّمه في وردك'} />
        ) : null}
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  passage: { gap: 2, marginBottom: 10 },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  markTxt: { fontSize: 14, fontWeight: '700' },
})

/**
 * The page reads its colours inside the reading scope: `useTokens()` at the
 * top of RiyadSectionScreenContent would otherwise see the app's own theme — white ink in dark
 * mode — while BookScreen paints sepia paper under it.
 */
export default function RiyadSectionScreen() {
  return (
    <ThemeScope mode="sepia">
      <RiyadSectionScreenContent />
    </ThemeScope>
  )
}
