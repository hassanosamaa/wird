import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap } from '@/store/unlocks'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useDaily } from '@/store/daily'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookText, BookProse, BookHeading } from '@/components/BookScreen'
import { BookShareAction } from '@/components/BookShare'
import { ExplainButton, ExplainSheet, type ExplainNote } from '@/components/ExplainSheet'
import { hasExplainable, splitPassages } from '@/services/explainSection'

const KEY = 'hadith'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One hadith, with al-Nawawi's own explanation underneath it. */
function HadithDetailScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, radius } = useTokens()

  const hadith = HADITHS.find((h) => h.index === Number(id))
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, HADITHS.length)
  const isToday = hadith?.index === lap.today
  const [revealed, setRevealed] = useState(false)
  /** The passage «اشرحلي» was pressed on, if the sheet is open. */
  const [explain, setExplain] = useState<{ title: string; text: string; notes: ExplainNote[]; key?: string } | null>(null)
  const hidden = isToday && lap.stage === 'recite' && !revealed

  const marked = useDaily((s) => (s.todayProgress()['hadith'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  if (!hadith) {
    return (
      <BookScreen>
        <ScreenHeader title="حديث" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الحديث" />
      </BookScreen>
    )
  }

  return (
    <BookScreen>
      <ScreenHeader
        title={hidden ? `الحديث ${toArabicNum(hadith.index)}` : hadith.title}
        subtitle={isToday ? 'حديث اليوم' : undefined}
        right={
          hidden ? undefined : (
            <BookShareAction title={hadith.title} text={hadith.text} source="الأربعون النووية" />
          )
        }
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {isToday ? <StageBanner lap={lap} /> : null}

        {hidden ? <RevealGate onReveal={() => setRevealed(true)} /> : (
        <>
        <BookPaper>
          <View style={s.paperBody}>
            <BookHeading big>{hadith.title}</BookHeading>
            <BookText>{hadith.text}</BookText>
            {/* The hadith itself: explained by the opening of its commentary,
                and any verse it quotes. */}
            <ExplainButton
              onPress={() => setExplain({
                title: hadith.title,
                text: hadith.text,
                key: String(hadith.index),
                notes: hadith.description
                  ? [{ title: 'معنى الحديث باختصار', body: briefOf(hadith.description) }]
                  : [],
              })}
            />
          </View>
        </BookPaper>

        {hadith.description ? (
          <BookPaper>
            <View style={s.paperBody}>
              <BookHeading>شرح وفوائد الحديث</BookHeading>
              {splitPassages(hadith.description.replace(/^شرح وفوائد الحديث\s*/, '')).map((part, i) => (
                <View key={i} style={s.passage}>
                  <BookProse>{part}</BookProse>
                  {hasExplainable(part) ? (
                    <ExplainButton
                      onPress={() => setExplain({ title: 'شرح الحديث · جزء ' + toArabicNum(i + 1), text: part, notes: [] })}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          </BookPaper>
        ) : null}

        <ExplainSheet
          visible={explain != null}
          onClose={() => setExplain(null)}
          title={explain?.title ?? ''}
          text={explain?.text}
          notes={explain?.notes}
          simple={explain?.key ? { book: 'nawawi', key: explain.key } : undefined}
        />
        </>
        )}

        {isToday && lap.stage === 'teach' ? (
          <ShareButton message={`${hadith.title}\n\n${hadith.text}`} />
        ) : null}

        {/* Only today's own hadith carries the wird — reading one found
            through the full list is not the same claim. */}
        {isToday ? (
          <PressableScale onPress={() => toggle('hadith')} haptic="Medium" scaleTo={0.97}>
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
              <Icon
                name="check"
                size={16}
                color={marked ? colors.success : colors.textOnPrimary}
              />
              <Text
                style={[s.markTxt, { color: marked ? colors.success : colors.textOnPrimary }]}
              >
                {markLabel(lap.stage, marked)}
              </Text>
            </View>
          </PressableScale>
        ) : null}

        <Text style={[s.footer, { color: colors.textSecondary }]}>
          الحديث {toArabicNum(hadith.index)} من {toArabicNum(HADITHS.length)}
        </Text>
      </ScrollView>
    </BookScreen>
  )
}

/** The first paragraph or two of a commentary — the gist, before the detail. */
function briefOf(description: string): string {
  const paras = description.replace(/^شرح وفوائد الحديث\s*/, '').split(/\n+/).map((p) => p.trim()).filter(Boolean)
  let out = ''
  for (const p of paras) {
    out += (out ? '\n' : '') + p
    if (out.length > 350) break
  }
  return out
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  passage: { gap: 2, marginBottom: 10 },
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
