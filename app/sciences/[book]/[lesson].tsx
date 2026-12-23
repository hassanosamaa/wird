import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Image, LayoutAnimation, ScrollView, StyleSheet, Text, TextInput, View,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { allLessons, sciBook, sciEntry, toArabicNum, type SciBookEntry } from '@/sciences'
import type { Comparison, Evidence, Lesson, LessonField, ReadingPathId } from '@/sciences/types'
import { buyBook, restorePurchases } from '@/sciences/purchase'
import { useChapterOpen, useSciProgress, useSciences } from '@/store/sciences'
import { useReadingStyle } from '@/store/readingPrefs'
import { ScreenHeader, EmptyState, SegmentedControl } from '@/components/ui'
import { ThemeScope } from '@/theme/ThemeProvider'
import {
  BookScreen, BookPaper, BookText, BookHeading, BookLabel, BookMeta, BookQuote, JUSTIFY, VintageButton,
} from '@/components/BookScreen'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { BODY_LEADING, BOOK_PT, SCIENCE, VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

/**
 * One lesson of a «علوم شرعية» book, in the book's order: the story, the
 * idea simply, an example, the explanation, the common mistake and its
 * correction, a comparison, «تعمق أكثر», the evidence, the thread to the
 * next lesson, then a question to reflect on and a small task. The reading
 * path the reader chose decides which of these are shown. Every text is the
 * book's, unchanged.
 */
function SciLessonContent() {
  const router = useRouter()
  const { book: bookId, lesson: lessonId } = useLocalSearchParams<{ book: string; lesson: string }>()
  const entry = sciEntry(String(bookId))
  const book = entry ? sciBook(entry.id) : undefined
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const ref = lessons.find((r) => r.lesson.id === lessonId)
  const progress = useSciProgress(String(bookId))
  const { open, finish, setPath } = useSciences.getState()
  const isOpen = useChapterOpen(String(bookId))
  const scroll = useRef<ScrollViewInstance>(null)

  const unlocked = !!ref && isOpen(ref.chapter.order)

  useEffect(() => {
    if (entry && ref && unlocked) open(entry.id, ref.lesson.id)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }, [entry?.id, ref?.lesson.id, unlocked])

  if (!entry || !book || !ref) {
    return (
      <BookScreen>
        <ScreenHeader title="درس" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الدرس" />
      </BookScreen>
    )
  }

  const { chapter, lesson, index, inChapter } = ref
  const paths = book.book.readingPaths
  const path = paths.find((p) => p.id === progress.path) ?? paths[0]
  const shows = (f: LessonField) => path.fields.includes(f)
  const next = lessons[index + 1]

  const goNext = () => {
    finish(entry.id, lesson.id)
    if (next) router.replace(`/sciences/${entry.id}/${next.lesson.id}` as never)
    else router.back()
  }

  // Read to the foot of the page: the lesson counts as read.
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 160) finish(entry.id, lesson.id)
  }

  return (
    <BookScreen>
      <ScreenHeader title={lesson.title} subtitle={`${book.book.title} · ${chapter.title}`} right={<ReadingPrefsAction />} />
      {!unlocked ? (
        <Paywall entry={entry} chapterId={chapter.id} onBack={() => router.replace(`/sciences/${entry.id}/${lessons[0].lesson.id}` as never)} />
      ) : (
        <ScrollView
          ref={scroll}
          contentContainerStyle={s.body}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={400}
        >
          <SegmentedControl<ReadingPathId>
            compact
            segments={paths.map((p) => ({ value: p.id, label: `${p.title} · ${toArabicNum(p.minutesPerLesson)} د` }))}
            selected={path.id}
            onSelect={(p) => setPath(entry.id, p)}
          />

          {inChapter === 0 && entry.images[chapter.id] ? (
            <Image
              source={entry.images[chapter.id]}
              style={s.art}
              resizeMode="cover"
              accessibilityLabel={chapter.image?.alt}
            />
          ) : null}

          <BookPaper>
            <View style={s.paper}>
              <BookMeta>
                الباب {toArabicNum(chapter.order)} · الدرس {toArabicNum(inChapter + 1)} من {toArabicNum(chapter.lessons.length)}
              </BookMeta>
              <BookHeading big>{lesson.title}</BookHeading>

              {shows('story') && lesson.story?.length ? <Story lines={lesson.story} /> : null}

              {shows('simple') && lesson.simple ? (
                <Part label="ببساطة"><BookText>{lesson.simple}</BookText></Part>
              ) : null}

              {shows('example') && lesson.example ? (
                <Part label="مثال من الحياة"><BookText>{lesson.example}</BookText></Part>
              ) : null}

              {shows('explanation') && lesson.explanation?.length ? (
                <Part label="الشرح"><BookText>{lesson.explanation.join('\n')}</BookText></Part>
              ) : null}

              {shows('misconception') && lesson.misconception ? <Misconception {...lesson.misconception} /> : null}

              {shows('comparison') && lesson.comparison ? <Table table={lesson.comparison} /> : null}

              {shows('deeper') && lesson.deeper ? <Deeper text={lesson.deeper} /> : null}

              {shows('evidence') && lesson.evidence?.length ? (
                <Part label="الدليل">
                  {lesson.evidence.map((e, i) => <EvidenceBlock key={i} e={e} />)}
                </Part>
              ) : null}

              {shows('thread') && lesson.thread ? <ThreadNote text={lesson.thread} /> : null}
            </View>
          </BookPaper>

          <VintageButton
            solid
            icon="arrowLeft"
            label={
              next
                ? next.chapter.id === chapter.id
                  ? `الدرس التالي: ${next.lesson.title}`
                  : `الباب التالي: ${next.chapter.title}`
                : 'أتممت الكتاب'
            }
            onPress={goNext}
          />

          {shows('reflection') && lesson.reflection ? (
            <BookPaper>
              <Reflection book={entry.id} lesson={lesson} />
            </BookPaper>
          ) : null}

          {shows('task') && lesson.task ? <Task book={entry.id} lesson={lesson} /> : null}
        </ScrollView>
      )}
    </BookScreen>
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

/** «تعمق أكثر»: closed until asked for, in the deep path's purple. */
function Deeper({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const r = useReadingStyle()
  const label = r.pt(BOOK_PT.label)
  return (
    <View style={[s.deeper, { borderColor: SCIENCE.deep }]}>
      <PressableScale
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'))
          setOpen((o) => !o)
        }}
        haptic="Light"
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={s.deeperHead}>
          <Text style={[s.rtl, { color: SCIENCE.deep, fontSize: label + 1, fontFamily: VINTAGE_FONTS.uiBold }]}>تعمق أكثر</Text>
          <View style={open ? s.flip : undefined}><Icon name="chevron" size={18} color={SCIENCE.deep} /></View>
        </View>
      </PressableScale>
      {open ? <View style={s.deeperBody}><BookText>{text}</BookText></View> : null}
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

/** A chapter past the first, before the book is bought. */
function Paywall({ entry, chapterId, onBack }: { entry: SciBookEntry; chapterId: string; onBack: () => void }) {
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      {entry.images[chapterId] ? <Image source={entry.images[chapterId]} style={[s.art, s.dim]} resizeMode="cover" /> : null}
      <BookPaper>
        <View style={s.paper}>
          <BookHeading big>الباب ده من الكتاب الكامل</BookHeading>
          <BookText>
            {`الباب الأول من «${entry.title}» ببلاش. اشترِ الكتاب مرة واحدة من متجر Google Play، يفتحلك الـ${toArabicNum(entry.chapters)} باب كلهم، ويفضل معاك من غير نت.`}
          </BookText>
        </View>
      </BookPaper>
      <VintageButton solid icon="lock" label="اشترِ الكتاب" onPress={() => buyBook(entry)} />
      <VintageButton label="استعادة الشراء" onPress={restorePurchases} />
      <VintageButton label="ارجع للباب الأول" onPress={onBack} />
    </ScrollView>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 14 },
  paper: { gap: 14 },
  part: { gap: 4 },
  rtl: { writingDirection: 'rtl', textAlign: 'left' },
  art: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14 },
  dim: { opacity: 0.6 },
  card: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, gap: 6 },
  tag: { marginTop: 2 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  td: { flex: 1, paddingVertical: 8, paddingHorizontal: 6 },
  deeper: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  deeperHead: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  deeperBody: { paddingHorizontal: 14, paddingBottom: 12 },
  flip: { transform: [{ rotate: '180deg' }] },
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
      <SciLessonContent />
    </ThemeScope>
  )
}
