import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { RIYAD } from '@/riyadSalihin'
import { useUnlocks } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookText, BookHeading } from '@/components/BookScreen'
import { BookShareAction } from '@/components/BookShare'
import { ExplainButton, ExplainSheet } from '@/components/ExplainSheet'
import { hasExplainable, splitPassages } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

const KEY = 'riyad'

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

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const unlocked = useUnlocks((s) => s.unlockedCount(KEY, RIYAD.length))
  const isToday = day === unlocked

  const marked = useDaily((s) => (s.todayProgress()['riyad'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)
  const [explain, setExplain] = useState<{ title: string; text: string; key: string } | null>(null)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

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
      <ScreenHeader
        title={section.section}
        subtitle={isToday ? `${section.book} · باب اليوم` : section.book}
        right={
          <BookShareAction
            title={section.section}
            text={section.content}
            source={`رياض الصالحين · ${section.book}`}
          />
        }
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <BookPaper>
          <View style={s.paperBody}>
            <BookHeading big>{section.section}</BookHeading>
            {splitPassages(section.content).map((part, i) => (
              <View key={i} style={s.passage}>
                <BookText>{part}</BookText>
                {/* Every passage once the book's explanations ship; before that,
                    only those quoting a verse. */}
                {hasBookExplain('riyad_al_salihin') || hasExplainable(part) ? (
                  <ExplainButton onPress={() => setExplain({ title: section.section, text: part, key: `${Number(id) + 1}:0:${i}` })} />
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
          simple={explain ? { book: 'riyad_al_salihin', key: explain.key } : undefined}
        />

        {/* Only today's own chapter carries the wird — reading one found
            through the full book is not the same claim. */}
        {isToday ? (
          <PressableScale onPress={() => toggle('riyad')} haptic="Medium" scaleTo={0.97}>
            <View
              style={[
                s.markBtn,
                {
                  borderRadius: radius.md,
                  backgroundColor: marked ? alpha(colors.success, 0.12) : colors.primary,
                  borderColor: marked ? colors.success : 'transparent',
                  borderWidth: marked ? 1 : 0,
                },
              ]}
            >
              <Icon name="check" size={16} color={marked ? colors.success : colors.textOnPrimary} />
              <Text style={[s.markTxt, { color: marked ? colors.success : colors.textOnPrimary }]}>
                {marked ? 'تمّ تعليمه في وردك' : 'قرأته — علّمه في وردك'}
              </Text>
            </View>
          </PressableScale>
        ) : null}
      </ScrollView>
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
