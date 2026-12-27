import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { PROPHET_STORIES, PROPHETS_TITLE, clock } from '@/prophetStories'
import { PROPHETS_INTRO, PROPHETS_NOTE, prophetTextsOf, type ProphetText } from '@/prophetTexts'
import { useProphetPlay } from '@/hooks/useProphetPlay'
import { useNoteReading } from '@/store/lastReading'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import {
  AntiqueDivider, BookHeading, BookLabel, BookMeta, BookPaper, BookQuote, BookScreen, BookText, VintageButton,
} from '@/components/BookScreen'
import { SaveSource } from '@/components/SaveSheet'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'

/** One lesson to read, with its recording a tap away: the prophets it tells of, one after another. */
function ProphetStoryContent() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { play, current, playing, resume } = useProphetPlay()

  const index = PROPHET_STORIES.findIndex((p) => p.file === id)
  const story = PROPHET_STORIES[index]
  const next = PROPHET_STORIES[index + 1]
  const texts = prophetTextsOf(String(id))

  useNoteReading(PROPHETS_TITLE, story?.item.title, `/prophets/${id}`)

  if (!story || texts.length === 0) {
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

  return (
    <BookScreen>
      {/* A tap on a paragraph offers to keep it in «المفضلة». */}
      <SaveSource value={{ kind: 'book', source: `${PROPHETS_TITLE} · ${story.name}`, route: `/prophets/${id}` }}>
      <ScreenHeader title={story.name} subtitle={story.note ?? story.greeting} right={<ReadingPrefsAction />} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <VintageButton solid icon={sounding ? 'pause' : 'play'} label={listen} onPress={() => play(story)} />

        {index === 0 ? <Intro /> : null}
        {texts.map((t) => <Story key={t.name} text={t} />)}

        {next ? (
          <VintageButton
            icon="arrowLeft"
            label={`القصة اللي بعدها: ${next.name}${next.note ? ` · ${next.note}` : ''}`}
            onPress={() => router.replace(`/prophets/${next.file}` as never)}
          />
        ) : null}
        <BookMeta center>{PROPHETS_NOTE}</BookMeta>
      </ScrollView>
      </SaveSource>
    </BookScreen>
  )
}

/** The series' opening, before the first story. */
function Intro() {
  return (
    <BookPaper>
      <View style={s.paper}>
        <BookHeading big>{PROPHETS_INTRO.title}</BookHeading>
        <BookText>{`${PROPHETS_INTRO.hook}\n${PROPHETS_INTRO.why}\n${PROPHETS_INTRO.how}`}</BookText>
        <BookQuote source={PROPHETS_INTRO.ayah.source}>{PROPHETS_INTRO.ayah.text}</BookQuote>
      </View>
    </BookPaper>
  )
}

function Story({ text }: { text: ProphetText }) {
  return (
    <BookPaper>
      <View style={s.paper}>
        <BookHeading big>{text.name}</BookHeading>
        <BookLabel>{text.part ? `${text.nickname} · ${text.part}` : text.nickname}</BookLabel>
        <BookText>{text.hook}</BookText>
        <AntiqueDivider />

        <BookText>{text.story.join('\n')}</BookText>
        <BookQuote source={text.ayah.source}>{text.ayah.text}</BookQuote>

        <View style={s.part}>
          <BookHeading>{text.miracle.title}</BookHeading>
          <BookText>{text.miracle.description}</BookText>
        </View>
        <View style={s.part}>
          <BookHeading>ابتلاؤه</BookHeading>
          <BookText>{bullets(text.endured)}</BookText>
        </View>
        <View style={s.part}>
          <BookHeading>نتعلم إيه؟</BookHeading>
          <BookText>{bullets(text.lessons)}</BookText>
        </View>
        <View style={s.part}>
          <BookHeading>وقفة</BookHeading>
          <BookText>{`${text.thought}\n${text.takeaway}`}</BookText>
          <BookLabel>اسأل نفسك</BookLabel>
          <BookText>{text.question}</BookText>
        </View>
        <BookMeta>{`القصة في القرآن: ${text.sources.join('، ')}`}</BookMeta>
      </View>
    </BookPaper>
  )
}

const bullets = (items: string[]) => items.map((t) => `– ${t}`).join('\n')

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paper: { gap: 8 },
  part: { gap: 4, marginTop: 12 },
})

/** Read inside the sepia scope, like every book page. */
export default function ProphetStoryScreen() {
  return (
    <ThemeScope mode="sepia">
      <ProphetStoryContent />
    </ThemeScope>
  )
}
