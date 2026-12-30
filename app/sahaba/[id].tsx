import React, { useEffect } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { SAHABA, SAHABA_KEY, SAHABA_SOURCE, SAHABA_TITLE } from '@/sahaba'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { BookScreen, BookPaper, BookText, BookHeading, pageOf, BookMeta, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One Companion's story, on the reading paper like the other books. */
export default function SahabiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const sahabi = SAHABA[index]
  const item = index + 1
  const router = useRouter()

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marked = useItemMarked(SAHABA_KEY, item, SAHABA.length)

  useEffect(() => { ensureStarted(SAHABA_KEY) }, [ensureStarted])
  useNoteReading(SAHABA_TITLE, sahabi?.name, `/sahaba/${id}`)

  if (!sahabi) {
    return (
      <BookScreen>
        <ScreenHeader title={SAHABA_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذه القصة" />
      </BookScreen>
    )
  }

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'sahaba', source: `${SAHABA_TITLE} · ${sahabi.name}`, route: `/sahaba/${id}` }}>
      <ScreenHeader title={sahabi.name} subtitle={SAHABA_TITLE} right={<ReadingPrefsAction />} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {sahabi.sections.map((section, i) => (
          <BookPaper key={i} page={pageOf(i + 1, sahabi.sections.length)}>
            <View style={s.paperBody}>
              {i === 0 ? <BookHeading big>{`${sahabi.name} رضي الله ${sahabi.female ? 'عنها' : 'عنه'}`}</BookHeading> : null}
              {section.title ? <BookHeading>{section.title}</BookHeading> : null}
              <BookText>{section.paragraphs.join('\n')}</BookText>
            </View>
          </BookPaper>
        ))}
        <VintageButton
          solid={!marked}
          done={marked}
          icon="check"
          onPress={() => toggleItem(SAHABA_KEY, SAHABA_KEY, item, SAHABA.length)}
          label={marked ? 'قريتها ✓ — اضغط لو عايز تشيل العلامة' : 'قريتها — علّم عليها'}
        />
        <VintageButton
          icon="link"
          onPress={() => router.push({ pathname: '/sahaba/map', params: { id: sahabi.id } } as never)}
          label={`علاقات${sahabi.female ? 'ها' : 'ه'} بالصحابة — على الخريطة`}
        />
        <BookMeta center>
          القصة {toArabicNum(item)} من {toArabicNum(SAHABA.length)} · {SAHABA_SOURCE}
        </BookMeta>
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
})
