import React, { useEffect } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { quizFor, useSeerahGate } from '@/seerahQuiz'
import { useNoteReading } from '@/store/lastReading'
import { SEERAH, SEERAH_KEY, SEERAH_SOURCE, SEERAH_TITLE, lessonFor, versesFor } from '@/seerah'
import { SeerahNote } from '@/components/SeerahNote'
import { SeerahVerses } from '@/components/SeerahVerses'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { BookScreen, BookPaper, BookPoint, BookText, BookHeading, pageOf, BookMeta, VintageButton } from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { Reveal, ScrollRevealScope, WordLine } from '@/components/ScrollReveal'
import { useReadingStyle } from '@/store/readingPrefs'
/** The heading of the section that follows the story in every chapter. */
const LINKS_TITLE = 'الأحداث مرتبطة ببعض إزاي؟'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One chapter of the seerah, on the reading paper like the other books. */
export default function SeerahChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const router = useRouter()
  const chapter = SEERAH[index]
  const day = index + 1
  const lesson = lessonFor(index)
  const shut = useSeerahGate(index)

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  // This chapter's own mark — the reader marks whichever chapter they finish.
  const marked = useItemMarked(SEERAH_KEY, day, SEERAH.length)

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])

  useNoteReading(SEERAH_TITLE, chapter?.title, `/seerah/${id}`)

  // A trial on the first chapter only: the page moving with the scroll.
  const animated = index === 0
  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y })
  const r = useReadingStyle()

  if (shut) return <BookScreen>{null}</BookScreen>
  if (!chapter) {
    return (
      <BookScreen>
        <ScreenHeader title={SEERAH_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  // The story may come in several scenes, each under its own heading, before
  // «الأحداث مرتبطة ببعض إزاي؟». The verses and the word-by-word lines are
  // keyed as if the story were one section: story = 0, links = 1, apply = 2.
  const linksAt = chapter.sections.findIndex((x) => x.title === LINKS_TITLE)
  const storyCount = linksAt > 0 ? linksAt : 1
  const logical = (i: number) => (i < storyCount ? 0 : i - storyCount + 1)
  /** The verses under section i: the story's under its last scene, the others under their own. */
  const versesAt = (i: number) =>
    i < storyCount ? (i === storyCount - 1 ? versesFor(index, 0) : []) : versesFor(index, logical(i))

  const footer = (
    <>
      {/* Every chapter can be marked; marking one ticks the day's wird. */}
      <VintageButton
        solid={!marked}
        done={marked}
        icon="check"
        onPress={() => toggleItem(SEERAH_KEY, SEERAH_KEY, day, SEERAH.length)}
        label={marked ? 'خلّصته ✓ — اضغط لو عايز تشيل العلامة' : 'خلّصته — علّم عليه'}
      />
      {/* The chapter's questions, to answer when the reader likes. */}
      {quizFor(index) ? (
        <VintageButton icon="bulb" onPress={() => router.push(`/seerah/quiz?id=${index}` as never)} label="الأسئلة على الباب" />
      ) : null}
      <BookMeta center>
        الباب {toArabicNum(day)} من {toArabicNum(SEERAH.length)} · {SEERAH_SOURCE}
      </BookMeta>
    </>
  )

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'seerah', source: `${SEERAH_TITLE} · ${chapter.title}`, route: `/seerah/${id}` }}>
      <ScreenHeader
        title={chapter.title}
        subtitle={SEERAH_TITLE}
        right={<ReadingPrefsAction />}
      />
      {animated ? (
        <Animated.ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
          <ScrollRevealScope scrollY={scrollY}>
            {chapter.sections.map((section, i) => (
              <BookPaper key={i} page={pageOf(i + 1, chapter.sections.length)}>
                <View style={s.paperBody}>
                  {i === 0 ? <Reveal order={0}><BookHeading big>{chapter.title}</BookHeading></Reveal> : null}
                  {section.title ? <Reveal><BookHeading>{section.title}</BookHeading></Reveal> : null}
                  <View style={s.paras}>
                    {section.paragraphs.map((p, k) =>
                      // How the events lead into one another: lit word by word as it is read.
                      logical(i) === 1 ? (
                        <BookPoint key={k}><WordLine text={p} style={{ color: r.color, fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily }} /></BookPoint>
                      ) : (
                        <Reveal key={k} order={k + 1}><BookText>{p}</BookText></Reveal>
                      ),
                    )}
                  </View>
                  <Reveal><SeerahVerses verses={versesAt(i)} /></Reveal>
                  {lesson && i === chapter.sections.length - 1 ? <Reveal><SeerahNote lesson={lesson} /></Reveal> : null}
                </View>
              </BookPaper>
            ))}
          </ScrollRevealScope>
          {footer}
        </Animated.ScrollView>
      ) : (
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          {chapter.sections.map((section, i) => (
            <BookPaper key={i} page={pageOf(i + 1, chapter.sections.length)}>
              <View style={s.paperBody}>
                {i === 0 ? <BookHeading big>{chapter.title}</BookHeading> : null}
                {section.title ? <BookHeading>{section.title}</BookHeading> : null}
                <BookText>{section.paragraphs.join('\n')}</BookText>
                {/* The verses about the chapter's events, under its story. */}
                <SeerahVerses verses={versesAt(i)} />
                {/* The chapter's note, once, under its last section. */}
                {lesson && i === chapter.sections.length - 1 ? <SeerahNote lesson={lesson} /> : null}
              </View>
            </BookPaper>
          ))}
          {footer}
        </ScrollView>
      )}
      </SaveSource>
    </BookScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paperBody: { gap: 4 },
  // The same gap BookText keeps between its paragraphs.
  paras: { gap: 6 },
})
