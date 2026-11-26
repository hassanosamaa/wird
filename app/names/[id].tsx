import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { NAMES } from '@/namesOfAllah'
import { useUnlocks, useLap } from '@/store/unlocks'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useDaily } from '@/store/daily'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookProse, BookHeading } from '@/components/BookScreen'
import { BookShareAction } from '@/components/BookShare'
import { ExplainButton, ExplainSheet } from '@/components/ExplainSheet'
import { versesWithName } from '@/services/explainSection'
import { hasBookExplain } from '@/services/bookExplain'

const KEY = 'names'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One of the ninety-nine, with its meaning and what reciting it is said to bring. */
function NameDetailScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, radius, typography } = useTokens()

  const name = NAMES.find((n) => n.id === Number(id))
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, NAMES.length)
  const isToday = name?.id === lap.today
  const [revealed, setRevealed] = useState(false)
  const [explaining, setExplaining] = useState(false)
  const hidden = isToday && lap.stage === 'recite' && !revealed

  const marked = useDaily((s) => (s.todayProgress()['names'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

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
      <ScreenHeader
        title={hidden ? `الاسم ${toArabicNum(name.id)}` : name.transliteration}
        subtitle={isToday ? 'اسم اليوم' : undefined}
        right={
          hidden ? undefined : (
            <BookShareAction
              title={name.name}
              text={[name.meaningAr, name.virtue].filter(Boolean).join('\n')}
              source="أسماء الله الحسنى"
            />
          )
        }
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
                color: colors.quranText,
                fontSize: 46,
                lineHeight: 84,
                fontFamily: typography.arabicBookBold,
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
            {/* A Name is best explained by the ayahs Allah uses it in. */}
            <ExplainButton onPress={() => setExplaining(true)} />
          </View>
        </BookPaper>

        <ExplainSheet
          visible={explaining}
          onClose={() => setExplaining(false)}
          title={name.name + ' · في القرآن'}
          // With the plain explanation shipped, the meaning note would only repeat it.
          notes={hasBookExplain('names') ? [] : [{ title: 'المعنى ببساطة', body: name.meaningAr }]}
          simple={{ book: 'names', key: String(name.id) }}
          loadQuotes={() => versesWithName(name.name)}
        />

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
        {isToday ? (
          <PressableScale onPress={() => toggle('names')} haptic="Medium" scaleTo={0.97}>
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
          الاسم {toArabicNum(name.id)} من {toArabicNum(NAMES.length)}
        </Text>
      </ScrollView>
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
