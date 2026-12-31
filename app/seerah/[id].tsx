import React, { useEffect, useMemo } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { quizFor, useSeerahGate } from '@/seerahQuiz'
import { useNoteReading } from '@/store/lastReading'
import { SEERAH, SEERAH_KEY, SEERAH_SOURCE, SEERAH_TITLE, lessonFor, versesFor, type SeerahVerse } from '@/seerah'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { BookMeta, BookScreen, pageOf, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
import { textBlocks, type TextBlock } from '@/reading/pages'

/** The heading of the section that follows the story in every chapter. */
const LINKS_TITLE = 'الأحداث مرتبطة ببعض إزاي؟'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** A verse about the event and how it connects; its place opens the mushaf on it. */
function verseBlock(v: SeerahVerse, open: (route: string) => void): TextBlock {
  const ayat = v.from === v.to ? toArabicNum(v.from) : `${toArabicNum(v.from)}–${toArabicNum(v.to)}`
  return {
    label: 'من القرآن',
    text: `﴿${v.text}﴾${v.note ? `\n${v.note}` : ''}`,
    source: `${v.name}: ${ayat}`,
    onSource: () => open(`/quran/${v.surah}?ayah=${v.from}`),
  }
}

/** One chapter of the seerah, a book like the others. */
export default function SeerahChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const router = useRouter()
  const chapter = SEERAH[index]
  const day = index + 1
  const shut = useSeerahGate(index)

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  // This chapter's own mark — the reader marks whichever chapter they finish.
  const marked = useItemMarked(SEERAH_KEY, day, SEERAH.length)

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])

  useNoteReading(SEERAH_TITLE, chapter?.title, `/seerah/${id}`)

  const text = useMemo(() => {
    if (!chapter) return []
    const open = (route: string) => router.push(route as never)
    // The story may come in several scenes, each under its own heading, before
    // «الأحداث مرتبطة ببعض إزاي؟». The verses are keyed as if the story were
    // one section: story = 0, links = 1, apply = 2.
    const linksAt = chapter.sections.findIndex((x) => x.title === LINKS_TITLE)
    const storyCount = linksAt > 0 ? linksAt : 1
    /** The verses after section i: the story's after its last scene, the others after their own. */
    const versesAt = (i: number) =>
      i < storyCount ? (i === storyCount - 1 ? versesFor(index, 0) : []) : versesFor(index, i - storyCount + 1)

    const lesson = lessonFor(index)
    return [
      ...chapter.sections.flatMap((section, i) => [
        ...textBlocks(section.paragraphs.join('\n'), { title: i === 0 ? chapter.title : undefined, heading: section.title ?? undefined }),
        ...versesAt(i).map((v) => verseBlock(v, open)),
      ]),
      // The chapter's note, once, at its end.
      ...(lesson
        ? [
            ...textBlocks(lesson.plain, { label: 'ببساطة' }),
            ...textBlocks(lesson.benefit, { label: 'هتستفاد إيه' }),
            ...(lesson.apply.length ? textBlocks(lesson.apply.map((a) => `– ${a}`).join('\n'), { label: 'طبّقها في حياتك' }) : []),
          ]
        : []),
    ]
  }, [chapter, index, router])

  if (shut) return <BookScreen>{null}</BookScreen>
  if (!chapter) {
    return (
      <BookScreen>
        <ScreenHeader title={SEERAH_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const end = (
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
      <BookMeta center>الباب {pageOf(day, SEERAH.length)} · {SEERAH_SOURCE}</BookMeta>
    </>
  )

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'seerah', source: `${SEERAH_TITLE} · ${chapter.title}`, route: `/seerah/${id}` }}>
      <BookReader key={id} book={SEERAH_TITLE} blocks={[...text, { node: end }]} />
    </SaveSource>
  )
}
