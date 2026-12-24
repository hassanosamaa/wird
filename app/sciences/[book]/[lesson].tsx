import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { allLessons, sciEntry, toArabicNum, type SciBookEntry } from '@/sciences'
import { useBookDownload, useSciBook } from '@/sciences/useBook'
import type { Comparison, Evidence, Lesson } from '@/sciences/types'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { useChapterOpen, useSciences } from '@/store/sciences'
import { useReadingStyle } from '@/store/readingPrefs'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import {
  BookScreen, BookPaper, BookText, BookHeading, BookLabel, BookMeta, BookQuote, JUSTIFY, VintageButton, WhitePage,
} from '@/components/BookScreen'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { BODY_LEADING, BOOK_PT, SCIENCE, VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

/**
 * A whole chapter of a «علوم شرعية» book on one white page, over the
 * book's cover: its lessons one after another, each in the book's
 * order — the story, the idea simply, an example, the explanation, the
 * common mistake and its correction, a comparison, «تعمق أكثر», the
 * evidence, the thread, a question to reflect on and a small task — every
 * text the book's, unchanged. At the foot, the next chapter; a locked one
 * asks for the book's purchase instead of opening.
 *
 * The route names any lesson of the chapter; the page is the chapter.
 */
function SciChapterContent() {
  const router = useRouter()
  const { book: bookId, lesson: lessonId } = useLocalSearchParams<{ book: string; lesson: string }>()
  const entry = sciEntry(String(bookId))
  const book = useSciBook(String(bookId))
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const ref = lessons.find((r) => r.lesson.id === lessonId)
  const { open, finish } = useSciences.getState()
  const isOpen = useChapterOpen(String(bookId))
  const scroll = useRef<ScrollViewInstance>(null)
  const [locked, setLocked] = useState<string | null>(null)
  const win = useWindowDimensions()

  // Open, and its text on the phone — not only its titles.
  const unlocked = !!ref && isOpen(ref.chapter.order) && !ref.chapter.locked

  useEffect(() => {
    if (entry && ref && unlocked) open(entry.id, ref.chapter.lessons[0].id)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }, [entry?.id, ref?.chapter.id, unlocked])

  if (!entry || !book || !ref) {
    return (
      <BookScreen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </BookScreen>
    )
  }

  const { chapter } = ref
  const next = book.chapters[book.chapters.findIndex((c) => c.id === chapter.id) + 1]
  const finishChapter = () => chapter.lessons.forEach((l) => finish(entry.id, l.id))

  const goNext = () => {
    finishChapter()
    if (!next) router.back()
    else if (!isOpen(next.order)) setLocked(next.title)
    else router.replace(`/sciences/${entry.id}/${next.lessons[0].id}` as never)
  }

  // Read to the foot of the page: the chapter counts as read.
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 160) finishChapter()
  }

  return (
    <BookScreen backdrop={entry.bookCover}>
      {/* Over the book's cover: back and «Aa» only; the titles are on the page. */}
      <ScreenHeader title="" right={<ReadingPrefsAction />} />
      {isOpen(chapter.order) && chapter.locked ? (
        <Download entry={entry} chapterId={chapter.id} />
      ) : !unlocked ? (
        // Reached without the home's lock (a link): ask, then step back.
        <BuyBookSheet entry={entry} chapter={chapter.title} onClose={() => router.back()} />
      ) : (
        <ScrollView
          ref={scroll}
          contentContainerStyle={s.body}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={400}
        >
          {/* The book's cover shows here, above the page. */}
          <View style={{ height: Math.round(win.height * 0.28) }} />

          <WhitePage>
            <BookPaper>
              <View style={s.paper}>
                <BookMeta>الباب {toArabicNum(chapter.order)} من {toArabicNum(book.chapters.length)}</BookMeta>
                <BookHeading big>{chapter.title}</BookHeading>
                {chapter.question ? <BookLabel>{chapter.question}</BookLabel> : null}
              </View>
            </BookPaper>

            {chapter.lessons.map((lesson, i) => (
              <LessonBlock key={lesson.id} book={entry.id} lesson={lesson} n={i + 1} of={chapter.lessons.length} />
            ))}

            <View style={s.foot}>
              <VintageButton
                solid
                icon="arrowLeft"
                label={next ? `الباب التالي: ${next.title}` : 'أتممت الكتاب'}
                onPress={goNext}
              />
            </View>
          </WhitePage>
        </ScrollView>
      )}
      <BuyBookSheet entry={entry} chapter={locked} onClose={() => setLocked(null)} />
    </BookScreen>
  )
}

/** One lesson inside its chapter's page, every part of it, then its reflection and task. */
function LessonBlock({ book, lesson, n, of }: { book: string; lesson: Lesson; n: number; of: number }) {
  return (
    <View style={s.lesson}>
      <BookPaper>
        <View style={s.paper}>
          <BookMeta>الدرس {toArabicNum(n)} من {toArabicNum(of)}</BookMeta>
          <BookHeading>{lesson.title}</BookHeading>

          {lesson.story?.length ? <Story lines={lesson.story} /> : null}

          {lesson.simple ? (
            <Part label="ببساطة"><BookText>{lesson.simple}</BookText></Part>
          ) : null}

          {lesson.example ? (
            <Part label="مثال من الحياة"><BookText>{lesson.example}</BookText></Part>
          ) : null}

          {lesson.explanation?.length ? (
            <Part label="الشرح"><BookText>{lesson.explanation.join('\n')}</BookText></Part>
          ) : null}

          {lesson.misconception ? <Misconception {...lesson.misconception} /> : null}

          {lesson.comparison ? <Table table={lesson.comparison} /> : null}

          {lesson.deeper ? <Deeper text={lesson.deeper} /> : null}

          {lesson.evidence?.length ? (
            <Part label="الدليل">
              {lesson.evidence.map((e, i) => <EvidenceBlock key={i} e={e} />)}
            </Part>
          ) : null}

          {lesson.thread ? <ThreadNote text={lesson.thread} /> : null}

          {lesson.reflection ? <Reflection book={book} lesson={lesson} /> : null}
        </View>
      </BookPaper>

      {lesson.task ? <View style={s.foot}><Task book={book} lesson={lesson} /></View> : null}
    </View>
  )
}

/* ───────────────────────────── the parts ───────────────────────────── */

/** A part of the lesson under its small brown heading. */
function Part({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.part}>
      <BookLabel>{label}</BookLabel>
      {children}
    </View>
  )
}

/**
 * The story that opens the lesson, on its warm card, line by line as the
 * book has it — who says what is left as written.
 */
function Story({ lines }: { lines: string[] }) {
  const r = useReadingStyle()
  return (
    <View style={[s.card, { backgroundColor: SCIENCE.storyBg }]}>
      <BookLabel>الموقف</BookLabel>
      {lines.map((line, i) => (
        <Text
          key={i}
          selectable
          style={[s.rtl, { color: r.color, fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily, textAlign: JUSTIFY }]}
        >
          {line}
        </Text>
      ))}
    </View>
  )
}

/** The common mistake, then «والصحيح». */
function Misconception({ wrong, right }: { wrong: string; right: string }) {
  const r = useReadingStyle()
  const label = r.pt(BOOK_PT.label)
  const text = { fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily, textAlign: JUSTIFY }
  return (
    <View style={[s.card, { backgroundColor: SCIENCE.wrongBg }]}>
      <Text style={[s.rtl, s.tag, { color: SCIENCE.wrong, fontSize: label, lineHeight: Math.round(label * 1.7), fontFamily: VINTAGE_FONTS.uiBold }]}>
        خطأ شائع
      </Text>
      <Text selectable style={[s.rtl, text, { color: VINTAGE.ink }]}>{wrong}</Text>
      <Text style={[s.rtl, s.tag, { color: VINTAGE.heading, fontSize: label, lineHeight: Math.round(label * 1.7), fontFamily: VINTAGE_FONTS.uiBold }]}>
        والصحيح
      </Text>
      <Text selectable style={[s.rtl, text, { color: VINTAGE.ink }]}>{right}</Text>
    </View>
  )
}

/** A comparison, as a small table: the heading row on pale green. */
function Table({ table }: { table: Comparison }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.index)
  const cell = { fontSize: size, lineHeight: Math.round(size * 1.6) }
  return (
    <Part label={table.title}>
      <View style={[s.table, { borderColor: VINTAGE.divider }]}>
        {[table.columns, ...table.rows].map((row, i) => (
          <View
            key={i}
            style={[s.tr, i > 0 && { borderTopColor: VINTAGE.divider, borderTopWidth: StyleSheet.hairlineWidth }, i === 0 && { backgroundColor: VINTAGE.quoteBg }]}
          >
            {row.map((c, j) => (
              <Text
                key={j}
                style={[s.td, s.rtl, cell, {
                  color: i === 0 || j === 0 ? VINTAGE.heading : VINTAGE.ink,
                  fontFamily: i === 0 || j === 0 ? VINTAGE_FONTS.uiBold : VINTAGE_FONTS.ui,
                }]}
              >
                {c}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </Part>
  )
}

/** «تعمق أكثر»: open like the rest, set apart in the deep path's purple. */
function Deeper({ text }: { text: string }) {
  const r = useReadingStyle()
  const label = r.pt(BOOK_PT.label)
  return (
    <View style={[s.deeper, { borderStartColor: SCIENCE.deep }]}>
      <Text style={[s.rtl, { color: SCIENCE.deep, fontSize: label, lineHeight: Math.round(label * 1.7), fontFamily: VINTAGE_FONTS.uiBold }]}>
        تعمق أكثر
      </Text>
      <BookText>{text}</BookText>
    </View>
  )
}

/**
 * An ayah in the Quran's own face with its vocalization, or a hadith as the
 * book quotes it — each with its reference, no ornament around it.
 */
function EvidenceBlock({ e }: { e: Evidence }) {
  const r = useReadingStyle()
  if (e.type === 'hadith') return <BookQuote source={e.reference}>{e.text}</BookQuote>
  // Amiri Quran at 22 against a body of 18, its lines at 2.2.
  const size = Math.round(r.fontSize * (22 / 18))
  const ref = r.pt(BOOK_PT.ref)
  return (
    <View style={[s.quote, { backgroundColor: VINTAGE.quoteBg }]}>
      <Text selectable style={[s.rtl, s.ayah, { color: VINTAGE.ink, fontSize: size, lineHeight: Math.round(size * 2.2), fontFamily: VINTAGE_FONTS.quran }]}>
        ﴿{e.textVocalized ?? e.text}﴾
      </Text>
      <Text style={[s.rtl, { color: VINTAGE.muted, fontSize: ref, lineHeight: Math.round(ref * 1.6), fontFamily: VINTAGE_FONTS.ui }]}>
        {e.reference}
      </Text>
    </View>
  )
}

/** The thread to the next lesson, on the gold line. */
function ThreadNote({ text }: { text: string }) {
  return (
    <View style={[s.thread, { borderStartColor: SCIENCE.thread }]}>
      <BookLabel>الخيط</BookLabel>
      <BookText>{text}</BookText>
    </View>
  )
}

/** «تأمل»: the question, and a page to answer it on, kept on the device. */
function Reflection({ book, lesson }: { book: string; lesson: Lesson }) {
  const saved = useSciences((s) => s.books[book]?.reflections[lesson.id] ?? '')
  const setReflection = useSciences((s) => s.setReflection)
  const r = useReadingStyle()
  return (
    <View style={s.part}>
      <BookLabel>تأمل</BookLabel>
      <BookText>{lesson.reflection}</BookText>
      <TextInput
        defaultValue={saved}
        onChangeText={(t) => setReflection(book, lesson.id, t)}
        placeholder="اكتب هنا… يتحفظ على جهازك"
        placeholderTextColor={VINTAGE.muted}
        multiline
        accessibilityLabel="إجابتك على سؤال التأمل"
        style={[s.input, s.rtl, {
          borderColor: VINTAGE.accent, color: VINTAGE.ink,
          fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: Math.round(r.fontSize * BODY_LEADING),
        }]}
      />
    </View>
  )
}

/** «مهمة»: the small task, ticked when done. */
function Task({ book, lesson }: { book: string; lesson: Lesson }) {
  const done = useSciences((s) => !!s.books[book]?.tasks.includes(lesson.id))
  const toggleTask = useSciences((s) => s.toggleTask)
  const r = useReadingStyle()
  return (
    <PressableScale
      onPress={() => toggleTask(book, lesson.id)}
      haptic="Light"
      scaleTo={0.98}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
    >
      <View style={[s.task, { borderColor: done ? VINTAGE.heading : VINTAGE.accent }]}>
        <View style={[s.box, { borderColor: VINTAGE.heading, backgroundColor: done ? VINTAGE.heading : 'transparent' }]}>
          {done ? <Icon name="check" size={16} color="#FFFFFF" /> : null}
        </View>
        <View style={s.taskText}>
          <BookLabel>مهمة</BookLabel>
          <Text style={[s.rtl, { color: VINTAGE.ink, fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily, textAlign: JUSTIFY }]}>
            {lesson.task}
          </Text>
        </View>
      </View>
    </PressableScale>
  )
}

/** A bought chapter whose text is not on the phone yet: fetch it, once. */
function Download({ entry, chapterId }: { entry: SciBookEntry; chapterId: string }) {
  const { busy, error, start } = useBookDownload(entry.id)
  const win = useWindowDimensions()
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <View style={{ height: Math.round(win.height * 0.28) }} />
      <WhitePage>
      <BookPaper>
        <View style={s.paper}>
          <BookHeading big>حمّل باقي الكتاب</BookHeading>
          <BookText>
            {error ?? `الكتاب بتاعك. حمّل باقي أبوابه مرة واحدة بالنت، وبعدها تقرا «${entry.title}» كله من غير نت.`}
          </BookText>
        </View>
      </BookPaper>
      <View style={s.foot}>
        <VintageButton solid icon="download" label={busy ? 'بيتحمّل…' : error ? 'جرّب تاني' : 'حمّل الكتاب'} onPress={busy ? () => {} : start} />
      </View>
      </WhitePage>
    </ScrollView>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 12, paddingBottom: 200 },
  foot: { gap: 14, paddingHorizontal: 8, paddingBottom: 14 },
  lesson: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: VINTAGE.divider },
  paper: { gap: 14 },
  part: { gap: 4 },
  rtl: { writingDirection: 'rtl', textAlign: 'left' },
  dim: { opacity: 0.6 },
  card: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, gap: 6 },
  tag: { marginTop: 2 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  td: { flex: 1, paddingVertical: 8, paddingHorizontal: 6 },
  deeper: { borderStartWidth: 3, paddingStart: 12, gap: 2 },
  quote: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, gap: 4, marginTop: 6 },
  ayah: { textAlign: 'center' },
  thread: { borderStartWidth: 3, paddingStart: 12, gap: 2 },
  input: { minHeight: 110, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: 'top', marginTop: 6 },
  task: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 12, padding: 14, minHeight: 48, alignItems: 'flex-start' },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  taskText: { flex: 1 },
})

/** Read inside the sepia scope, like every book page. */
export default function SciLessonScreen() {
  return (
    <ThemeScope mode="sepia">
      <SciChapterContent />
    </ThemeScope>
  )
}
