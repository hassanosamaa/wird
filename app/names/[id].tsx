import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { NAMES } from '@/namesOfAllah'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookProse, BookHeading, BookMeta, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { VINTAGE } from '@/theme/vintage'
import { useReadingStyle } from '@/store/readingPrefs'
import { InlineExplain } from '@/components/ExplainSheet'

const KEY = 'names'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One of the ninety-nine, with its meaning and what reciting it is said to bring. */
function NameDetailScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, radius, typography } = useTokens()
  const reading = useReadingStyle()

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

  if (!name) {
    return (
      <BookScreen>
        <ScreenHeader title="اسم" />
        <EmptyState icon="sun" title="تعذّر العثور على هذا الاسم" />
      </BookScreen>
    )
  }

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'book', source: `أسماء الله الحسنى · ${name.name}`, route: `/names/${id}` }}>
      <ScreenHeader
        title={hidden ? `الاسم ${toArabicNum(name.id)}` : name.transliteration}
        subtitle={isToday ? 'اسم اليوم' : undefined}
        right={<ReadingPrefsAction />}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {isToday ? <StageBanner lap={lap} /> : null}

        {hidden ? <RevealGate onReveal={() => setRevealed(true)} /> : (
        <>
        <BookPaper>
          <Text
            style={[
              s.name,
              {
                color: VINTAGE.heading,
                fontSize: 46,
                lineHeight: 84,
                fontFamily: reading.boldFamily,
              },
            ]}
          >
            {name.name}
          </Text>
          <Text style={[s.descEn, { color: colors.textSecondary }]}>{name.transliteration}</Text>
        </BookPaper>

        <BookPaper>
          <View style={s.paperBody}>
            <BookHeading>المعنى</BookHeading>
            <BookProse>{name.meaningAr}</BookProse>
            <Text style={[s.descEn, { color: colors.textSecondary }]}>{name.meaningEn}</Text>
            {/* The plain explanation, read together with the meaning. */}
            <InlineExplain always book="names" explainKey={String(name.id)} />
          </View>
        </BookPaper>

        {name.virtue ? (
          <BookPaper>
            <View style={s.paperBody}>
              <BookHeading>فضل هذا الاسم</BookHeading>
              <BookProse>{name.virtue}</BookProse>
            </View>
          </BookPaper>
        ) : null}
        </>
        )}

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

        <BookMeta center>
          الاسم {toArabicNum(name.id)} من {toArabicNum(NAMES.length)}
        </BookMeta>
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  name: { textAlign: 'center', writingDirection: 'rtl' },
  paperBody: { gap: 4 },
  descEn: { fontSize: 12, lineHeight: 20, textAlign: 'center', marginTop: 4, fontStyle: 'italic' },
  footer: { fontSize: 11, textAlign: 'center', marginTop: 4, writingDirection: 'rtl' },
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
