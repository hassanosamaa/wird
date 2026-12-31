import React, { useMemo } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { PROPHET_STORIES, PROPHETS_TITLE, clock } from '@/prophetStories'
import { PROPHETS_INTRO, PROPHETS_NOTE, prophetTextsOf, type ProphetText } from '@/prophetTexts'
import { useProphetPlay } from '@/hooks/useProphetPlay'
import { useNoteReading } from '@/store/lastReading'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import { BookMeta, BookScreen, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
import { textBlocks, type TextBlock } from '@/reading/pages'

/** One lesson to read, with its recording a tap away: the prophets it tells of, one after another. */
function ProphetStoryContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { play, current, playing, resume } = useProphetPlay()

  const index = PROPHET_STORIES.findIndex((p) => p.file === id)
  const story = PROPHET_STORIES[index]
  const next = PROPHET_STORIES[index + 1]
  const text = useMemo(
    () => [...(index === 0 ? intro() : []), ...prophetTextsOf(String(id)).flatMap(storyBlocks)],
    [id, index],
  )

  useNoteReading(PROPHETS_TITLE, story?.item.title, `/prophets/${id}`)

  if (!story || text.length === 0) {
    return (
      <BookScreen>
        <ScreenHeader title={PROPHETS_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذه القصة" />
      </BookScreen>
    )
  }

  const sounding = story === current && playing
  const listen = sounding
    ? 'إيقاف مؤقت'
    : story === current || story === resume ? 'كمّل الاستماع للدرس' : `اسمع الدرس كامل (${clock(story.seconds)})`

  const end = (
    <>
      <VintageButton solid icon={sounding ? 'pause' : 'play'} label={listen} onPress={() => play(story)} />
      {next ? (
        <VintageButton
          icon="arrowLeft"
          label={`القصة اللي بعدها: ${next.name}${next.note ? ` · ${next.note}` : ''}`}
          onPress={() => router.replace(`/prophets/${next.file}` as never)}
        />
      ) : null}
      <BookMeta center>{PROPHETS_NOTE}</BookMeta>
    </>
  )

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'book', source: `${PROPHETS_TITLE} · ${story.name}`, route: `/prophets/${id}` }}>
      <BookReader key={id} book={PROPHETS_TITLE} blocks={[...text, { node: end }]} />
    </SaveSource>
  )
}

/** The series' opening, before the first story. */
const intro = (): TextBlock[] => [
  ...textBlocks(`${PROPHETS_INTRO.hook}\n${PROPHETS_INTRO.why}\n${PROPHETS_INTRO.how}`, { title: PROPHETS_INTRO.title }),
  { text: PROPHETS_INTRO.ayah.text, source: PROPHETS_INTRO.ayah.source },
]

const storyBlocks = (t: ProphetText): TextBlock[] => [
  ...textBlocks(t.hook, { title: t.name, label: t.part ? `${t.nickname} · ${t.part}` : t.nickname }),
  ...textBlocks(t.story.join('\n')),
  { text: t.ayah.text, source: t.ayah.source },
  ...textBlocks(t.miracle.description, { heading: t.miracle.title }),
  ...textBlocks(bullets(t.endured), { heading: 'ابتلاؤه' }),
  ...textBlocks(bullets(t.lessons), { heading: 'نتعلم إيه؟' }),
  ...textBlocks(`${t.thought}\n${t.takeaway}`, { heading: 'وقفة' }),
  { text: t.question, label: 'اسأل نفسك', source: `القصة في القرآن: ${t.sources.join('، ')}` },
]

const bullets = (items: string[]) => items.map((t) => `– ${t}`).join('\n')

/** Read inside the sepia scope, like every book page. */
export default function ProphetStoryScreen() {
  return (
    <ThemeScope mode="sepia">
      <ProphetStoryContent />
    </ThemeScope>
  )
}
