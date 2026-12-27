import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { HADITHS } from '@/hadithNawawi'
import { useUnlocks, useLap, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { StageBanner, RevealGate, ShareButton, markLabel } from '@/components/LapStage'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BookScreen, BookPaper, BookQuote, BookProse, BookText, BookHeading, BookLabel, BookMeta, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { ExplainButton, ExplainSheet, EXPLAIN_ON, type ExplainNote } from '@/components/ExplainSheet'
import { AudioRow } from '@/components/AudioRow'
import { nawawiAudioOf } from '@/nawawiAudio'
import { hasExplainable, splitPassages } from '@/services/explainSection'

const KEY = 'hadith'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One hadith: its meaning in short and how to live by it, the long commentary folded under them. */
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
  /** The long commentary, folded until asked for. */
  const [full, setFull] = useState(false)
  const audio = nawawiAudioOf(hadith?.index ?? 0)
  const hidden = isToday && lap.stage === 'recite' && !revealed

  // This hadith's own mark: today's is the first one not yet marked, so it
  // waits until it is done, and several can be marked in a day.
  const marked = useItemMarked(KEY, hadith?.index ?? 0, HADITHS.length)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  useNoteReading('الأربعون النووية', hadith ? (hidden ? `الحديث ${toArabicNum(hadith.index)}` : hadith.title) : undefined, `/hadith/${id}`)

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
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'hadith', source: `الأربعون النووية · ${hadith.title}`, route: `/hadith/${id}` }}>
      <ScreenHeader
        title={hidden ? `الحديث ${toArabicNum(hadith.index)}` : hadith.title}
        subtitle={isToday ? 'حديث اليوم' : undefined}
        right={<ReadingPrefsAction />}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {isToday ? <StageBanner lap={lap} /> : null}

        {hidden ? <RevealGate onReveal={() => setRevealed(true)} /> : (
        <>
        <BookPaper>
          <View style={s.paperBody}>
            <BookHeading big>{hadith.name}</BookHeading>
            <BookQuote>{hadith.text}</BookQuote>
            {hadith.life ? (
              <>
                <View style={s.part}>
                  <BookLabel>ببساطة</BookLabel>
                  <BookText>{hadith.life.simple}</BookText>
                </View>
                <View style={s.part}>
                  <BookHeading>إزاي أستفيد بيه في حياتي؟</BookHeading>
                  <BookText>{hadith.life.life.map((t) => `– ${t}`).join('\n')}</BookText>
                </View>
                <View style={s.part}>
                  <BookLabel>جرّب النهارده</BookLabel>
                  <BookText>{hadith.life.today}</BookText>
                </View>
              </>
            ) : null}
          </View>
        </BookPaper>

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
        {hadith.description && full ? (
          <BookPaper>
            <View style={s.paperBody}>
              <BookHeading>شرح وفوائد الحديث</BookHeading>
              {(EXPLAIN_ON
                ? splitPassages(hadith.description.replace(/^شرح وفوائد الحديث\s*/, ''))
                : [hadith.description.replace(/^شرح وفوائد الحديث\s*/, '')]
              ).map((part, i) => (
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
        <VintageButton
          solid={isToday || !marked}
          done={marked}
          icon="check"
          onPress={() => toggleItem('hadith', KEY, hadith.index, HADITHS.length)}
          label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : isToday ? markLabel(lap.stage, false) : 'خلّصته — علّم عليه'}
        />

        <BookMeta center>
          الحديث {toArabicNum(hadith.index)} من {toArabicNum(HADITHS.length)}
        </BookMeta>
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  part: { gap: 4, marginTop: 12 },
  audio: { gap: 8, paddingHorizontal: 8 },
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
