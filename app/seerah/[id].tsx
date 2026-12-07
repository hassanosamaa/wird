import React, { useEffect } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { SEERAH, SEERAH_KEY, SEERAH_SOURCE, SEERAH_TITLE, lessonFor, versesFor } from '@/seerah'
import { SeerahNote } from '@/components/SeerahNote'
import { SeerahVerses } from '@/components/SeerahVerses'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { BookScreen, BookPaper, BookText, BookHeading, BookMeta, VintageButton } from '@/components/BookScreen'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One chapter of the seerah, on the reading paper like the other books. */
export default function SeerahChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const chapter = SEERAH[index]
  const day = index + 1
  const lesson = lessonFor(index)

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  // This chapter's own mark — the reader marks whichever chapter they finish.
  const marked = useItemMarked(SEERAH_KEY, day, SEERAH.length)

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])

  useNoteReading(SEERAH_TITLE, chapter?.title, `/seerah/${id}`)

  if (!chapter) {
    return (
      <BookScreen>
        <ScreenHeader title={SEERAH_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  return (
    <BookScreen>
      <ScreenHeader
        title={chapter.title}
        subtitle={SEERAH_TITLE}
        right={<ReadingPrefsAction />}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {chapter.sections.map((section, i) => (
          <BookPaper key={i}>
            <View style={s.paperBody}>
              {i === 0 ? <BookHeading big>{chapter.title}</BookHeading> : null}
              {section.title ? <BookHeading>{section.title}</BookHeading> : null}
              <BookText>{section.paragraphs.join('\n')}</BookText>
              {/* The verses about the chapter's events, under its story. */}
              <SeerahVerses verses={versesFor(index, i)} />
              {/* The chapter's note, once, under its last section. */}
              {lesson && i === chapter.sections.length - 1 ? <SeerahNote lesson={lesson} /> : null}
            </View>
          </BookPaper>
        ))}

        {/* Every chapter can be marked; marking one ticks the day's wird. */}
        <VintageButton
          solid={!marked}
          done={marked}
          icon="check"
          onPress={() => toggleItem(SEERAH_KEY, SEERAH_KEY, day, SEERAH.length)}
          label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : 'خلّصته — علّم عليه'}
        />

        <BookMeta center>
          الباب {toArabicNum(day)} من {toArabicNum(SEERAH.length)} · {SEERAH_SOURCE}
        </BookMeta>
      </ScrollView>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
})
