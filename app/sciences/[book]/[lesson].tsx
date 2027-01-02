import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler,
  FadeIn, SlideInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { allLessons, sciEntry, toArabicNum, type SciBookEntry } from '@/sciences'
import { useBookDownload, useSciBook } from '@/sciences/useBook'
import type { Chapter, Comparison, Evidence, Lesson } from '@/sciences/types'
import {
  glass, glossSplit, interactiveFor, SCI_FONTS, useSciPage, withChapter, type SciPage, type GlossPart, type Term, splitLinks, storyDialogue, useSciLook, type SciLook, type StoryLine,
} from '@/sciences/interactive'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { DrawnCheck, EvidenceSheet, GlassBackdrop, GlossSheet, SciButton, rtl } from '@/components/sciences/SciParts'
import Svg, { Path } from 'react-native-svg'
import { CloseHead, LookBack, MindMap, Practice, TestYourself, Threads } from '@/components/sciences/ChapterEnd'
import { useNoteReading } from '@/store/lastReading'
import { useAyahVoice } from '@/hooks/useAyahVoice'
import { BAR, Believe, GOLD, Look, NAVY, Pinned, Think } from '@/components/sciences/Scenes'
import { Reveal, ScrollContext, Section, useInView, useSideInset } from '@/components/sciences/Scroll'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ReadingSound, ReadingSoundControl } from '@/components/ReadingSound'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { FONT_MAX, FONT_MIN, useChapterOpen, useSciences } from '@/store/sciences'
import { finishLesson } from '@/store/progress'

/**
 * A chapter of a «علوم شرعية» book as one page, read by scrolling. At the
 * top its opening — the sky, the question, the columns — then its lessons
 * one under another: the story as a dialogue between الحسن and الشيخ عصام,
 * «ببساطة» coming clear word by word, the explanation, the common mistake,
 * the evidence with its ayah lit and its tafsir, the reflection and the
 * task. Every block rises into place as it scrolls in and sinks back when
 * the reader scrolls up; with «تقليل الحركة» on, everything is simply there.
 * At the foot, the next chapter. Every text is the book's, unchanged.
 */
export default function SciChapterScreen() {
  const router = useRouter()
  const { book: bookId, lesson: lessonId, enter } = useLocalSearchParams<{ book: string; lesson: string; enter?: string }>()
  const entry = sciEntry(String(bookId))
  const book = useSciBook(String(bookId))
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const ref = lessons.find((r) => r.lesson.id === lessonId)
  const isOpen = useChapterOpen(String(bookId))
  const c = useSciLook()

  if (!entry || !book || !ref) {
    return (
      <Screen>
        <ScreenHeader title="باب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </Screen>
    )
  }
  const { chapter } = ref
  if (!isOpen(chapter.order)) {
    // Reached without the home's lock (a link): ask, then step back.
    return (
      <View style={[s.fill, { backgroundColor: c.bg }]}>
        <BuyBookSheet entry={entry} chapter={chapter.title} onClose={() => router.back()} />
      </View>
    )
  }
  if (chapter.locked) return <Download entry={entry} />
  return <ChapterPage key={chapter.id} entry={entry} chapter={chapter} focus={ref.lesson.id} enter={enter === '1'} />
}

/** The bar over the page: dark glass, the text behind it faintly through. */
const BAR_GLASS = 'rgba(22,27,40,0.82)'

/* ───────────────────────────── the page ───────────────────────────── */

function ChapterPage({ entry, chapter, focus, enter }: { entry: SciBookEntry; chapter: Chapter; focus: string; enter: boolean }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: W, height: H } = useWindowDimensions()
  const reduced = useReducedMotion()
  const base = useSciLook()
  // The chapter's own light behind the glass.
  const c = useMemo(() => withChapter(base, chapter.order), [base, chapter.order])
  const book = useSciBook(entry.id)!
  useNoteReading(entry.title, chapter.title, `/sciences/${entry.id}/${focus}`)
  // Only what the page shows: the size and the night. Progress is read
  // and written straight on the store, so scrolling never re-renders it.
  const fs = useSciences((st) => st.fontPx)
  const page = useSciPage()
  const isOpen = useChapterOpen(entry.id)
  const [saved] = useState(() => useSciences.getState().books[entry.id]?.offsets?.[chapter.id])
  const read = useRef<Set<string>>(null as never)
  if (!read.current) read.current = new Set(useSciences.getState().books[entry.id]?.done ?? [])
  const extra = interactiveFor(entry.id)
  const journey = chapter.journey

  const y = useSharedValue(0)
  const scroller = useAnimatedRef<Animated.ScrollView>()
  const [sheet, setSheet] = useState<{ lesson: Lesson; index: number } | null>(null)
  const [locked, setLocked] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const inset = useSideInset()

  // The opening's three scenes: three screens to watch the sky, two to
  // read, three to build. Without motion, one screen each.
  const LA = journey ? (reduced ? H : H * 3) : 0
  const LB = journey ? (reduced ? H : H * 2) : 0
  const LC = journey ? (reduced ? H : H * 3) : 0
  const opening = LA + LB + LC

  // Where each lesson lies, for the bar's label and for ticking it read.
  const places = useRef<Record<string, { top: number; height: number }>>({})
  const label = useRef<(t: string) => void>(() => {})
  const contentH = useSharedValue(1)
  const height = useRef(1)
  const onPlace = (v: number) => {
    let now = v < LA - H / 2 ? 'انظر' : v < LA + LB - H / 2 ? 'تفكّر' : v < opening - H / 2 ? 'آمن' : ''
    for (const l of chapter.lessons) {
      const at = places.current[l.id]
      if (!at) continue
      if (!now && v + H * 0.35 >= at.top) now = l.title
      // Read to its end: the lesson counts as read.
      if (v + H >= at.top + at.height && !read.current.has(l.id)) {
        read.current.add(l.id)
        finishLesson(entry.id, l.id)
      }
    }
    if (now) label.current(now)
  }
  const save = (v: number) => useSciences.getState().setOffset(entry.id, chapter.id, v)
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => { y.value = e.contentOffset.y },
    onEndDrag: (e) => { runOnJS(save)(e.contentOffset.y) },
    onMomentumEnd: (e) => { runOnJS(save)(e.contentOffset.y) },
  })
  useAnimatedReaction(
    () => Math.round(y.value / 40),
    (v, prev) => { if (v !== prev) runOnJS(onPlace)(v * 40) },
  )

  // Back where the reader stopped — or at the lesson they came for.
  const restored = useRef(false)
  const restore = () => {
    if (restored.current) return
    const target = saved ?? (focus !== chapter.lessons[0].id ? places.current[focus]?.top : undefined)
    if (target === undefined) { restored.current = true; return }
    if (height.current < target + H) return
    restored.current = true
    scroller.current?.scrollTo({ y: target, animated: false })
  }

  const barW = W - 24
  const progress = useAnimatedStyle(() => ({
    width: interpolate(y.value, [0, Math.max(contentH.value - H, 1)], [0, barW], Extrapolation.CLAMP),
  }))

  const ci = book.chapters.findIndex((x) => x.id === chapter.id)
  const next = book.chapters[ci + 1]
  // Between chapters the page goes dark into the next one's night sky, and
  // the next page comes up out of it — the journey carries straight on.
  const veil = useSharedValue(enter && !reduced ? 1 : 0)
  useEffect(() => {
    if (enter && !reduced) veil.value = withTiming(0, { duration: 520 })
  }, [])
  const go = (target: Chapter) => router.replace(`/sciences/${entry.id}/${target.lessons[0].id}?enter=1` as never)
  const leave = (target: Chapter) => {
    if (reduced) return go(target)
    veil.value = withTiming(1, { duration: 420 }, (done) => { if (done) runOnJS(go)(target) })
  }
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }))
  const openChapter = useCallback((target: Chapter) => {
    if (!isOpen(target.order)) return setLocked(target.title)
    leave(target)
  }, [isOpen, entry.id, reduced])
  const goNext = () => {
    chapter.lessons.forEach((l) => finishLesson(entry.id, l.id))
    if (!next) return router.back()
    if (!isOpen(next.order)) return setLocked(next.title)
    leave(next)
  }

  const terms = useMemo(() => book.glossary ?? [], [book])
  const [term, setTerm] = useState<Term | null>(null)
  const ids = useMemo(() => chapter.lessons.map((l) => l.id), [chapter])
  const [quote, setQuote] = useState<{ lesson: string; text: string } | null>(null)
  const openQuote = useCallback((lesson: string, text: string) => setQuote({ lesson, text }), [])
  const openEvidence = useCallback((lesson: Lesson, index: number) => setSheet({ lesson, index }), [])
  const openBuild = useCallback((lesson: string) => router.push(`/sciences/${entry.id}/dalil/${lesson}` as never), [entry.id])
  const onTops = useMemo(
    () => Object.fromEntries(chapter.lessons.map((l) => [l.id, (top: number, h: number) => {
      places.current[l.id] = { top, height: h }
      requestAnimationFrame(restore)
    }])),
    [chapter],
  )

  // The page opens on what it needs — its opening and first lesson, or
  // every lesson when it must scroll back down — and adds the rest a
  // frame at a time, so the screen comes up at once.
  const all = chapter.lessons.length
  const [shown, setShown] = useState(() => (saved !== undefined || focus !== chapter.lessons[0].id ? all : 1))
  useEffect(() => {
    if (shown >= all) return
    const t = setTimeout(() => setShown((n) => n + 1), 60)
    return () => clearTimeout(t)
  }, [shown, all])

  const focusOn = useSciences((st) => st.focus)
  const focusing = useSharedValue(focusOn ? 1 : 0)
  useEffect(() => { focusing.value = withTiming(focusOn ? 1 : 0, { duration: reduced ? 0 : 280 }) }, [focusOn, reduced])
  const ctx = useMemo(() => ({ y, H, reduced, focus: focusing }), [H, reduced])
  return (
    <ScrollContext.Provider value={ctx}>
     <AyahVoice>
      <View style={[s.fill, { backgroundColor: c.bg }]}>
        <GlassBackdrop y={y} look={c} />
        <StatusBar style="light" />
        <Animated.ScrollView
          ref={scroller}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={(_w, h) => { height.current = h; contentH.value = h; requestAnimationFrame(restore) }}
        >
          {journey ? (
            <>
              <Pinned y={y} start={0} len={LA} H={H}>
                <Look y={y} len={LA} H={H} W={W} reduced={reduced} look={journey.look} />
              </Pinned>
              <Pinned y={y} start={LA} len={LB} H={H}>
                <Think y={y} start={LA} len={LB} H={H} reduced={reduced} journey={journey} top={insets.top} />
              </Pinned>
              <Pinned y={y} start={LA + LB} len={LC} H={H}>
                <Believe y={y} start={LA + LB} len={LC} H={H} W={W} reduced={reduced} journey={journey} top={insets.top} />
              </Pinned>
            </>
          ) : (
            <View style={{ height: insets.top + 70 }} />
          )}

          {chapter.lessons.slice(0, shown).map((l, i) => (
            <Section
              key={l.id}
              style={[s.lesson, { paddingHorizontal: inset }]}
              onTop={onTops[l.id]}
            >
              <LessonBlocks
                book={entry.id}
                lesson={l}
                n={i + 1}
                of={chapter.lessons.length}
                fs={fs}
                c={c}
                links={extra.links[l.id]}
                meanings={extra.meanings}
                hasBuild={!!extra.build[l.id]}
                onEvidence={openEvidence}
                onBuild={openBuild}
                terms={terms}
                onTerm={setTerm}
                onQuote={openQuote}
                ids={ids}
              />
            </Section>
          ))}

          {shown >= all ? (
            <>
              <CloseHead c={c} />
              {chapter.mindmap ? <MindMap map={chapter.mindmap} c={c} /> : null}
              <LookBack chapter={chapter} c={c} fs={fs} />
              <TestYourself chapter={chapter} c={c} />
              <Practice book={entry.id} chapter={chapter} c={c} />
              <Threads book={book} chapter={chapter} c={c} onOpen={openChapter} />
            </>
          ) : null}

          <View style={[s.end, { paddingHorizontal: inset, paddingBottom: insets.bottom + 32, backgroundColor: shown >= all ? c.band : 'transparent' }]}>
            <SciButton label={next ? `الباب التالي: ${next.title}` : 'أتممت الكتاب'} onPress={goNext} />
          </View>
        </Animated.ScrollView>

        {/* The bar over the page: the chapter, where in it, the size, the night. */}
        <View style={[s.bar, { top: insets.top + 8, width: barW, backgroundColor: BAR_GLASS, borderColor: 'rgba(255,255,255,0.14)', borderWidth: 1 }]}>
          <BarButton icon="x" onPress={() => router.back()} label="إغلاق الباب" />
          <View style={s.barText}>
            <Text style={[rtl, s.barTitle]} numberOfLines={1}>الباب {toArabicNum(chapter.order)}: {chapter.title}</Text>
            <StageLabel first={journey ? 'انظر' : chapter.lessons[0].title} set={label} />
          </View>
          <BarButton text="Aa" on={panel} onPress={() => setPanel(!panel)} label="إعدادات القراءة" />
          <Animated.View style={[s.barLine, progress]} />
        </View>
        {panel ? <Settings top={insets.top + 64} fs={fs} page={page} focus={focusOn} onClose={() => setPanel(false)} /> : null}

        <EvidenceSheet
          book={entry.id}
          lessonId={sheet?.lesson.id ?? ''}
          index={sheet?.index ?? 0}
          e={sheet ? sheet.lesson.evidence?.[sheet.index] : undefined}
          onClose={() => setSheet(null)}
        />
        <BuyBookSheet entry={entry} chapter={locked} onClose={() => setLocked(null)} />
        <GlossSheet item={term} onClose={() => setTerm(null)} />
        <QuoteSheet book={entry.id} item={quote} c={c} onClose={() => setQuote(null)} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: NAVY }, veilStyle]} />
      </View>
     </AyahVoice>
    </ScrollContext.Provider>
  )
}

/** Where in the chapter the reader is: its own state, so the page does not re-render as it scrolls. */
function StageLabel({ first, set }: { first: string; set: React.MutableRefObject<(t: string) => void> }) {
  const [text, setText] = useState(first)
  set.current = setText
  return <Text style={[rtl, s.barStage]} numberOfLines={1} accessibilityLiveRegion="polite">{text}</Text>
}

/**
 * The reading settings, opened from «Aa»: the text's size, day or night,
 * and «وضع التركيز» — kept off the bar so the chapter's name has room.
 */
function Settings({ top, fs, page, focus, onClose }: { top: number; fs: number; page: SciPage; focus: boolean; onClose: () => void }) {
  const st = useSciences.getState()
  return (
    <>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="إغلاق الإعدادات" />
      <Animated.View entering={FadeIn.duration(160)} style={[s.panel, { top }]} accessibilityViewIsModal>
        <Text style={[rtl, s.panelLabel]}>حجم الخط</Text>
        <View style={s.panelRow}>
          <PanelButton label="أ−" hint="تصغير الخط" disabled={fs <= FONT_MIN} onPress={() => st.setFontPx(fs - 2)} />
          <Text style={s.panelValue}>{toArabicNum(fs)}</Text>
          <PanelButton label="أ+" hint="تكبير الخط" disabled={fs >= FONT_MAX} onPress={() => st.setFontPx(fs + 2)} />
        </View>
        <Text style={[rtl, s.panelLabel]}>الصفحة</Text>
        <View style={s.panelRow}>
          <PanelButton label="نهار" on={page === 'day'} onPress={() => st.setPage('day')} />
          <PanelButton label="ليل" on={page === 'night'} onPress={() => st.setPage('night')} />
          <PanelButton label="سراج" hint="سراج: ألوان دافئة للقراءة قبل النوم" on={page === 'lamp'} onPress={() => st.setPage('lamp')} />
        </View>
        <Text style={[rtl, s.panelLabel]}>صوت مع القراءة</Text>
        <ReadingSoundControl look={PANEL_SOUND} />
        <Text style={[rtl, s.panelLabel]}>وضع التركيز</Text>
        <View style={s.panelRow}>
          <PanelButton label="مطفأ" on={!focus} onPress={() => st.setFocus(false)} />
          <PanelButton label="مُشغَّل" on={focus} onPress={() => st.setFocus(true)} />
        </View>
        <Text style={[rtl, s.panelNote]}>في وضع التركيز تبقى الفقرة التي في وسط الشاشة واضحة، ويخفت ما حولها.</Text>
      </Animated.View>
    </>
  )
}

const PANEL_SOUND = { text: '#E6E2D8', accent: GOLD, track: 'rgba(255,255,255,0.14)', fill: 'transparent', rim: 'rgba(255,255,255,0.14)' }

function PanelButton({ label, hint, on, disabled, onPress }: { label: string; hint?: string; on?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      style={[s.panelButton, on && s.panelButtonOn, disabled && { opacity: 0.35 }]}
    >
      <Text style={[s.panelButtonText, on && { color: '#121A33' }]}>{label}</Text>
    </Pressable>
  )
}

function BarButton({ icon, text, small, on, onPress, disabled, label }: {
  icon?: 'x'; text?: string; small?: boolean; on?: boolean; onPress: () => void; disabled?: boolean; label: string
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: on }}
      style={[s.barButton, disabled && { opacity: 0.35 }]}
    >
      {icon ? <Icon name={icon} size={18} color={on ? GOLD : '#E6E2D8'} /> : (
        <Text style={{ color: on ? GOLD : '#E6E2D8', fontFamily: SCI_FONTS.uiBold, fontSize: small ? 14 : 17 }}>{text}</Text>
      )}
    </Pressable>
  )
}

/* ───────────────────────────── a lesson ───────────────────────────── */

const LessonBlocks = React.memo(function LessonBlocks({
  book, lesson, n, of, fs, c, links, meanings, hasBuild, onEvidence, onBuild, terms, onTerm, onQuote, ids,
}: {
  book: string; lesson: Lesson; n: number; of: number; fs: number; c: SciLook
  links?: { text: string; evidence: number }[]; meanings: Record<string, string>
  hasBuild: boolean; onEvidence: (lesson: Lesson, i: number) => void; onBuild: (lesson: string) => void
  terms: Term[]; onTerm: (t: Term) => void; onQuote: (lesson: string, text: string) => void
  ids: string[]
}) {
  const keep = useCallback((text: string) => onQuote(lesson.id, text), [lesson.id, onQuote])
  const evidence = useCallback((i: number) => onEvidence(lesson, i), [lesson, onEvidence])
  // The glossary's terms, each marked the first time the lesson uses it.
  const gloss = useMemo(() => {
    const used = new Set<string>()
    return {
      example: glossSplit(lesson.example ?? '', terms, used),
      explanation: (lesson.explanation ?? []).map((t) => glossSplit(t, terms, used)),
      deeper: glossSplit(lesson.deeper ?? '', terms, used),
    }
  }, [lesson, terms])
  const body = { fontFamily: SCI_FONTS.body, fontSize: fs - 3, lineHeight: Math.round((fs - 3) * 1.9), color: c.text }
  const dialogue = useMemo(() => storyDialogue(lesson.story ?? []), [lesson.story])
  return (
    <>
      <Reveal style={s.divider}>
        <View style={[s.dividerRule, { backgroundColor: c.line }]} />
        <View style={[s.dividerPill, glass(c)]} accessible accessibilityLabel={`الدرس ${toArabicNum(n)} من ${toArabicNum(of)}`}>
          <Text style={[s.kind, { color: c.muted }]}>الدرس {toArabicNum(n)} من {toArabicNum(of)}</Text>
          <View style={s.dots}>
            {ids.map((id, i) => <Dot key={id} book={book} lesson={id} here={i === n - 1} c={c} />)}
          </View>
        </View>
        <View style={[s.dividerRule, { backgroundColor: c.line }]} />
      </Reveal>
      <Reveal style={s.head}>
        <Text style={[s.bigNum, { color: c.primary }]} importantForAccessibility="no">{toArabicNum(n)}</Text>
        <Text style={[rtl, s.title, { color: c.primary }]} accessibilityRole="header">{lesson.title}</Text>
      </Reveal>

      {dialogue.map((d, i) => (
        <Bubble key={i} line={d} c={c} first={dialogue[i - 1]?.who !== d.who} onKeep={keep} />
      ))}

      {lesson.simple ? (
        <>
          <PartTitle text="ببساطة" c={c} />
          <ClearWords text={lesson.simple} links={links} fs={fs} c={c} onEvidence={evidence} />
        </>
      ) : null}

      {lesson.example ? (
        <>
          <PartTitle text="مثال من الحياة" c={c} />
          <Reveal><Glossed parts={gloss.example} style={body} c={c} onTerm={onTerm} onKeep={keep} /></Reveal>
        </>
      ) : null}

      {lesson.explanation?.length ? <PartTitle text="الشرح" c={c} /> : null}
      {lesson.explanation?.map((p, i) => (
        <Reveal key={i}><Glossed parts={gloss.explanation[i]} style={body} c={c} onTerm={onTerm} onKeep={keep} /></Reveal>
      ))}

      {lesson.misconception ? (
        <Reveal><WhichIsRight id={lesson.id} m={lesson.misconception} fs={fs} c={c} /></Reveal>
      ) : null}

      {lesson.comparison ? <Table t={lesson.comparison} c={c} /> : null}

      {lesson.evidence?.length ? <PartTitle text="الدليل" c={c} /> : null}
      {lesson.evidence?.map((e, i) =>
        e.type === 'quran' ? (
          <AyahBlock key={i} e={e} c={c} fs={fs} meaning={meanings[`${lesson.id}#${i}`]} onOpen={() => evidence(i)} />
        ) : (
          <Reveal key={i} style={[s.box, glass(c)]}>
            <Text style={[rtl, s.kind, { color: c.muted }]}>حديث</Text>
            <Text selectable style={[rtl, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: fs - 3, lineHeight: Math.round((fs - 3) * 1.85) }]}>«{e.text}»</Text>
            <Text style={[rtl, s.ref, { color: c.muted }]}>{e.reference}</Text>
            {meanings[`${lesson.id}#${i}`] ? (
              <Text style={[rtl, s.ui, { color: c.text }]}>{meanings[`${lesson.id}#${i}`]}</Text>
            ) : null}
          </Reveal>
        ),
      )}
      {hasBuild ? <Reveal><SciButton kind="outline" label="ابنِ الدليل بنفسك" onPress={() => onBuild(lesson.id)} /></Reveal> : null}

      {lesson.deeper ? (
        <Reveal style={[s.thread, { borderStartColor: c.primary }]}>
          <Text style={[rtl, s.label, { color: c.primary }]}>تعمق أكثر</Text>
          <Glossed parts={gloss.deeper} style={body} c={c} onTerm={onTerm} onKeep={keep} />
        </Reveal>
      ) : null}

      {lesson.task ? <Reveal><Task book={book} lesson={lesson} c={c} /></Reveal> : null}

      {lesson.thread ? (
        <Reveal style={[s.thread, { borderStartColor: c.goldText }]}>
          <Text style={[rtl, s.label, { color: c.muted }]}>الخيط</Text>
          <Text style={[rtl, s.ui, { color: c.text }]}>{lesson.thread}</Text>
        </Reveal>
      ) : null}

      {lesson.reflection ? <Breath book={book} lesson={lesson} c={c} /> : null}
    </>
  )
})

/** A paragraph whose glossary terms are dotted and open their definition. */
function Glossed({ parts, style, c, onTerm, onKeep }: { parts: GlossPart[]; style: object; c: SciLook; onTerm: (t: Term) => void; onKeep: (text: string) => void }) {
  // Set like a printed page: both edges straight. A long press keeps a sentence of it.
  return (
    <Text
      style={[justify, style]}
      onLongPress={() => onKeep(parts.map((x) => x.text).join(''))}
      accessibilityHint="اضغط مطولًا لتحفظ جملة منها في دفتري"
    >
      {parts.map((x, i) =>
        x.term ? (
          <Text
            key={i}
            onPress={() => onTerm(x.term!)}
            accessibilityRole="button"
            accessibilityHint="يفتح تعريف المصطلح"
            style={{ color: c.primary, textDecorationLine: 'underline', textDecorationStyle: 'dotted' }}
          >
            {x.text}
          </Text>
        ) : x.text,
      )}
    </Text>
  )
}

/**
 * One lesson of the chapter in the divider's row: a ring for the lesson
 * here, filled once read — and the moment it is read, a small gold pulse.
 * No score: only the sense of a lesson finished.
 */
function Dot({ book, lesson, here, c }: { book: string; lesson: string; here: boolean; c: SciLook }) {
  const read = useSciences((st) => !!st.books[book]?.done.includes(lesson))
  const reduced = useReducedMotion()
  const pulse = useSharedValue(0)
  const was = useRef(read)
  useEffect(() => {
    if (read && !was.current && !reduced) {
      pulse.value = withSequence(withTiming(1, { duration: 260 }), withTiming(0, { duration: 520 }))
    }
    was.current = read
  }, [read, reduced])
  const ring = useAnimatedStyle(() => ({ opacity: pulse.value, transform: [{ scale: 1 + pulse.value * 1.6 }] }))
  return (
    <View style={s.dotBox}>
      <Animated.View style={[s.dotPulse, { backgroundColor: c.gold }, ring]} />
      <View
        style={[
          s.dot,
          { backgroundColor: read ? c.primary : 'transparent', borderColor: read || here ? c.primary : c.line },
          here && !read && { borderWidth: 1.5 },
        ]}
      />
    </View>
  )
}

/** A part of the lesson begins: a small diamond, its name, and a rule running to the end of the line. */
function PartTitle({ text, c }: { text: string; c: SciLook }) {
  return (
    <Reveal style={s.partTitle}>
      <View style={[s.diamond, { backgroundColor: c.primary }]} />
      <Text style={[s.partText, { color: c.primary }]} accessibilityRole="header">{text}</Text>
      <View style={[s.partRule, { backgroundColor: c.line }]} />
    </Reveal>
  )
}

const NAMES = { hassan: 'الحسن', essam: 'الشيخ عصام' } as const

/**
 * A line of the story. الشيخ عصام speaks from the start side, الحسن from
 * the end; the narrator's lines sit between them. A line that only opens
 * with its speaker («قال الحسن:») drops that opening — the bubble says who.
 */
function Bubble({ line, c, first, onKeep }: { line: StoryLine; c: SciLook; first: boolean; onKeep: (text: string) => void }) {
  if (line.who === 'narrator') {
    return (
      <Reveal style={s.narration}>
        <Text style={[s.narrationText, { color: c.muted }]}>{line.text}</Text>
      </Reveal>
    )
  }
  const colon = line.text.indexOf(':')
  const head = line.text.slice(0, colon)
  const plain = colon > 0 && /^ف?(قال|سأل|أجاب|رد|ابتسم|ضحك)(\s+(الشيخ|الحسن|عصام))?(\s+\S+)?$/.test(head.trim())
  const text = plain ? line.text.slice(colon + 1).trim() : line.text
  const sheikh = line.who === 'essam'
  // A speaker's run of lines reads as one turn: the name and the letter
  // once, at its first line, and the bubbles close together under it.
  const mark = first ? (
    <View style={[s.avatar, sheikh ? glass(c) : { backgroundColor: c.soft, borderColor: c.edge, borderWidth: 1 }]} importantForAccessibility="no">
      <Text style={[s.avatarText, { color: sheikh ? c.goldText : c.primary }]}>{sheikh ? 'ع' : 'ح'}</Text>
    </View>
  ) : <View style={s.avatarSpace} />
  return (
    <Reveal
      from={sheikh ? 'start' : 'end'}
      style={[s.bubbleRow, { justifyContent: sheikh ? 'flex-start' : 'flex-end' }, !first && s.bubbleNext]}
    >
      {sheikh ? mark : null}
      <View style={[s.bubbleCol, { alignItems: sheikh ? 'flex-start' : 'flex-end' }]}>
        {first ? <Text style={[s.who, { color: sheikh ? c.goldText : c.primary }]}>{NAMES[line.who]}</Text> : null}
        <View
          style={[
            s.bubble,
            glass(c),
            !sheikh && { backgroundColor: c.soft },
            first && (sheikh ? { borderTopStartRadius: 4 } : { borderTopEndRadius: 4 }),
          ]}
          accessible
          accessibilityLabel={`${NAMES[line.who]}: ${text}`}
        >
          {/* At a turn's first line, a small tail toward whoever speaks. */}
          {first ? (
            <Svg width={11} height={15} style={[s.tail, sheikh ? s.tailStart : s.tailEnd]} pointerEvents="none">
              <Path
                d={sheikh ? 'M0 0.5 L10.5 0.5 Q3 4 0 14.5 Z' : 'M11 0.5 L0.5 0.5 Q8 4 11 14.5 Z'}
                fill={sheikh ? c.card : c.soft}
              />
              <Path
                d={sheikh ? 'M0 0.5 L10.5 0.5 Q3 4 0 14.5' : 'M11 0.5 L0.5 0.5 Q8 4 11 14.5'}
                stroke={c.edge}
                strokeWidth={1}
                fill="none"
              />
            </Svg>
          ) : null}
          <Text style={[rtl, s.bubbleText, { color: c.text }]} onLongPress={() => onKeep(text)}>{text}</Text>
        </View>
      </View>
      {sheikh ? null : mark}
    </Reveal>
  )
}

/** «ببساطة»: a paragraph whose faint words come clear one after another; its linked words open their evidence. */
function ClearWords({
  text, links, fs, c, onEvidence,
}: { text: string; links?: { text: string; evidence: number }[]; fs: number; c: SciLook; onEvidence: (i: number) => void }) {
  const { p, clear, y, onLayout } = useInView(0.5, 0.85)
  const dim = useAnimatedStyle(() => ({ opacity: clear(y.value) }))
  // Phrases of three words come clear together: a third as many moving
  // parts as word by word, and the same light running along the line.
  const words = useMemo(() => {
    const out: { w: string; evidence?: number; lead?: boolean }[] = []
    for (const part of splitLinks(text, links)) {
      const ws = part.text.split(/\s+/).filter(Boolean)
      if (part.evidence !== undefined) { out.push({ w: ws.join(' '), evidence: part.evidence }); continue }
      // The paragraph opens on its first word set large, as old books did.
      if (!out.length && ws.length) out.push({ w: ws.shift()!, lead: true })
      for (let i = 0; i < ws.length; i += 3) out.push({ w: ws.slice(i, i + 3).join(' ') })
    }
    return out
  }, [text, links])
  const style = useMemo(() => ({ fontFamily: SCI_FONTS.body, fontSize: fs, lineHeight: Math.round(fs * 1.95), color: c.text }), [fs, c])
  const lead = useMemo(
    () => ({ fontFamily: SCI_FONTS.bodyBold, fontSize: Math.round(fs * 1.55), lineHeight: Math.round(fs * 2.3), color: c.goldText }),
    [fs, c],
  )
  return (
    <Animated.View onLayout={onLayout} style={[s.words, s.keyCard, glass(c), dim]} accessible accessibilityLabel={text}>
      {/* The lesson's own sentence to keep, set between large faint quotes. */}
      <Text style={[s.keyQuote, s.keyOpen, { color: c.primary }]} importantForAccessibility="no">«</Text>
      <Text style={[s.keyQuote, s.keyClose, { color: c.primary }]} importantForAccessibility="no">»</Text>
      {words.map((x, i) => (
        <Word key={i} p={p} y={y} i={i} n={words.length} style={x.lead ? lead : style}>
          {x.evidence === undefined ? (
            x.w + ' '
          ) : (
            <Text onPress={() => onEvidence(x.evidence!)} style={{ color: c.primary, textDecorationLine: 'underline' }}>{x.w + ' '}</Text>
          )}
        </Word>
      ))}
    </Animated.View>
  )
}

function Word({ p, y, i, n, style, children }: { p: (v: number) => number; y: SharedValue<number>; i: number; n: number; style: object; children: React.ReactNode }) {
  const a = useAnimatedStyle(() => ({ opacity: 0.18 + 0.82 * Math.min(Math.max(p(y.value) * (n + 3) - i, 0), 1) }))
  return <Animated.Text style={[style, a]}>{children}</Animated.Text>
}

/** An ayah lit word by word as it scrolls in, then its source and its tafsir. */
function AyahBlock({ e, c, fs, meaning, onOpen }: { e: Extract<Evidence, { type: 'quran' }>; c: SciLook; fs: number; meaning?: string; onOpen: () => void }) {
  // The ayah follows the reader's size, a step above the text around it.
  const face = useMemo(() => ({ fontFamily: SCI_FONTS.quran, fontSize: fs + 1, lineHeight: Math.round((fs + 1) * 2.1), color: c.ayah }), [fs, c])
  const { p, clear, y, onLayout } = useInView(0.35, 0.85)
  const dim = useAnimatedStyle(() => ({ opacity: clear(y.value) }))
  const words = useMemo(() => {
    const ws = (e.textVocalized ?? e.text).split(/\s+/)
    // A long ayah lights two words at a time.
    if (ws.length <= 18) return ws
    const out: string[] = []
    for (let i = 0; i < ws.length; i += 2) out.push(ws.slice(i, i + 2).join(' '))
    return out
  }, [e])
  return (
    <Animated.View onLayout={onLayout} style={[s.box, glass(c), dim]}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${e.text}، ${e.reference}`} accessibilityHint="يفتح الدليل">
        {/* A frame within the glass: a gold hairline with a diamond at its head and foot. */}
        <View style={[s.frame, { borderColor: c.gold }]}>
          <View style={[s.frameMark, s.frameTop, { backgroundColor: c.gold, borderColor: c.bg }]} />
          <View style={s.ayah}>
            <Text style={face}>﴿</Text>
            {words.map((w, i) => <AyahWord key={i} p={p} y={y} i={i} n={words.length} face={face}>{w}</AyahWord>)}
            <Text style={face}>﴾</Text>
          </View>
          <View style={[s.frameMark, s.frameFoot, { backgroundColor: c.gold, borderColor: c.bg }]} />
        </View>
      </Pressable>
      <View style={s.refRow}>
        <Text style={[s.ref, { color: c.muted }]}>{e.reference}</Text>
        <Listen e={e} c={c} />
      </View>
      {meaning ? <Text style={[rtl, s.ui, { color: c.text }]}>{meaning}</Text> : null}
      {e.tafsir ? <Tafsir text={e.tafsir} c={c} /> : null}
    </Animated.View>
  )
}

/** «التفسير الميسر» folded under the ayah, opened with a tap, so the page stays short for whoever does not need it. */
function Tafsir({ text, c }: { text: string; c: SciLook }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={[s.tafsir, { borderTopColor: c.line }]}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'إخفاء التفسير الميسر' : 'اعرض التفسير الميسر'}
        style={s.tafsirHead}
      >
        <Text style={[rtl, s.kind, s.flex, { color: c.primary }]}>التفسير الميسر</Text>
        <Text style={[s.tafsirToggle, { color: c.primary }]}>{open ? 'إخفاء' : 'اعرض'}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevron" size={16} color={c.primary} />
        </View>
      </Pressable>
      {open ? (
        <Animated.Text entering={FadeIn.duration(200)} selectable style={[justify, s.ui, { color: c.text }]}>{text}</Animated.Text>
      ) : null}
    </View>
  )
}

/** A long-pressed paragraph cut into its sentences: tap one to keep it in «دفتري». */
function QuoteSheet({ book, item, c, onClose }: { book: string; item: { lesson: string; text: string } | null; c: SciLook; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const kept = useSciences((st) => st.books[book]?.quotes)
  const sentences = useMemo(
    () => (item?.text.match(/[^.؟!؛]+[.؟!؛]*/g) ?? []).map((t) => t.trim()).filter((t) => t.length > 3),
    [item],
  )
  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="إغلاق" />
      {item ? (
        <Animated.View entering={SlideInDown.duration(280)} accessibilityViewIsModal style={[s.quoteSheet, { backgroundColor: c.bg, paddingBottom: 24 + insets.bottom }]}>
          <View style={s.quoteHead}>
            <Text style={[rtl, s.flex, s.label, { color: c.primary }]}>احفظ جملة في دفتري</Text>
            <SciButton kind="quiet" icon="x" onPress={onClose} accessibilityLabel="إغلاق" />
          </View>
          <Text style={[rtl, s.panelHint, { color: c.muted }]}>اختر الجملة التي تريد أن تحتفظ بها.</Text>
          <ScrollView contentContainerStyle={s.quoteList} showsVerticalScrollIndicator={false}>
            {sentences.map((t, i) => {
              const done = !!kept?.some((q) => q.lesson === item.lesson && q.text === t)
              return (
                <Pressable
                  key={i}
                  disabled={done}
                  onPress={() => useSciences.getState().addQuote(book, item.lesson, t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: done }}
                  style={[s.quoteItem, glass(c), done && { borderColor: c.primary, backgroundColor: c.soft }]}
                >
                  <Text style={[justify, s.quoteText, { color: c.text }]}>{t}</Text>
                  <Text style={[s.kind, { color: done ? c.primary : c.muted }]}>{done ? 'اتحفظت في دفتري ✓' : 'احفظها'}</Text>
                </Pressable>
              )
            })}
          </ScrollView>
        </Animated.View>
      ) : null}
    </Modal>
  )
}

function AyahWord({ p, y, i, n, face, children }: { p: (v: number) => number; y: SharedValue<number>; i: number; n: number; face: object; children: string }) {
  const a = useAnimatedStyle(() => ({ opacity: 0.22 + 0.78 * Math.min(Math.max(p(y.value) * (n + 2) - i, 0), 1) }))
  return <Animated.Text style={[face, a]}>{children + ' '}</Animated.Text>
}

/* ───────────────────────────── the recitation ───────────────────────────── */

interface Voice { playing: string | null; loading: boolean; failed: string | null; toggle: (key: string, e: Extract<Evidence, { type: 'quran' }>) => void }
const VoiceContext = createContext<Voice>({ playing: null, loading: false, failed: null, toggle: () => {} })

/**
 * One voice for the page: the reciter the reader chose for the mushaf, the
 * ayah or ayat of an evidence once over. Its own context, so only the
 * listen buttons redraw while it plays; it stops when the page closes.
 */
function AyahVoice({ children }: { children: React.ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null)
  const want = useRef<string | null>(null)
  const voice = useAyahVoice(() => setFailed(want.current))
  const s0 = voice.session
  const playing = s0 && !s0.paused ? `${s0.surah}:${s0.from}-${s0.to}` : null
  const toggle = useCallback((key: string, e: Extract<Evidence, { type: 'quran' }>) => {
    setFailed(null)
    if (playing === key) return voice.stop()
    want.current = key
    const from = e.ayahFrom!
    const to = e.ayahTo ?? from
    if (from === to) voice.play(e.surah!, from)
    else voice.playSurah(e.surah!, { from, to })
  }, [playing, voice])
  const value = useMemo(() => ({ playing, loading: voice.loading, failed, toggle }), [playing, voice.loading, failed, toggle])
  return (
    <VoiceContext.Provider value={value}>
      {/* Silent under a recitation. */}
      <ReadingSound quiet={!!playing} />
      {children}
    </VoiceContext.Provider>
  )
}

function Listen({ e, c }: { e: Extract<Evidence, { type: 'quran' }>; c: SciLook }) {
  const voice = useContext(VoiceContext)
  if (!e.surah || !e.ayahFrom) return null
  const key = `${e.surah}:${e.ayahFrom}-${e.ayahTo ?? e.ayahFrom}`
  const on = voice.playing === key
  const failed = voice.failed === key
  return (
    <Pressable
      onPress={() => voice.toggle(key, e)}
      accessibilityRole="button"
      accessibilityLabel={on ? 'أوقف التلاوة' : `استمع إلى ${e.reference}`}
      style={[s.listen, { borderColor: on ? c.primary : c.control, backgroundColor: on ? c.soft : 'transparent' }]}
    >
      <Icon name={on ? 'pause' : 'play'} size={15} color={c.primary} />
      <Text style={[s.listenText, { color: c.primary }]}>
        {failed ? 'تعذّرت التلاوة' : on && voice.loading ? 'بتتحمّل…' : on ? 'أوقف' : 'استمع'}
      </Text>
    </Pressable>
  )
}

/* ───────────────────────────── which is right ───────────────────────────── */

/**
 * «خطأ شائع» asked rather than told: the mistake and the truth side by
 * side, in an order fixed per lesson, and the reader picks. Then the book's
 * answer shows: the truth marked, the mistake struck through. No score.
 */
function WhichIsRight({ id, m, fs, c }: { id: string; m: { wrong: string; right: string }; fs: number; c: SciLook }) {
  const [picked, setPicked] = useState<'right' | 'wrong' | null>(null)
  const rightFirst = [...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 2 === 0
  const order: ('right' | 'wrong')[] = rightFirst ? ['right', 'wrong'] : ['wrong', 'right']
  const text = { fontFamily: SCI_FONTS.body, fontSize: fs - 4, lineHeight: Math.round((fs - 4) * 1.8) }
  return (
    <View style={[s.box, glass(c)]}>
      <Text style={[rtl, s.label, { color: c.primary }]}>خطأ شائع: أيّهما الصحيح؟</Text>
      {order.map((k) => {
        const shown = picked !== null
        const isRight = k === 'right'
        const border = !shown ? c.control : isRight ? c.primary : c.line
        return (
          <Pressable
            key={k}
            disabled={shown}
            onPress={() => setPicked(k)}
            accessibilityRole="button"
            accessibilityState={{ selected: picked === k, disabled: shown }}
            accessibilityLabel={shown ? `${isRight ? 'الصحيح' : 'الخطأ'}: ${m[k]}` : m[k]}
            style={[s.choice, { borderColor: border, backgroundColor: shown && isRight ? c.soft : c.card }]}
          >
            {shown ? (
              <Text style={[s.kind, { color: isRight ? c.primary : c.wrong }]}>
                {isRight ? 'الصحيح' : 'الخطأ الشائع'}{picked === k ? ' · اختيارك' : ''}
              </Text>
            ) : null}
            <Text style={[rtl, text, { color: shown && !isRight ? c.muted : c.text }, shown && !isRight && { textDecorationLine: 'line-through' }]}>{m[k]}</Text>
          </Pressable>
        )
      })}
      {picked === 'wrong' ? <Text style={[rtl, s.ui, { color: c.text }]}>دي من الأخطاء اللي بتتكرر كتير. الصحيح هو المعلَّم فوق.</Text> : null}
    </View>
  )
}

/* ───────────────────────────── the small parts ───────────────────────────── */

/**
 * The book's comparison. On a phone each column is its own glass card —
 * its name at the head, the row names down its side — swiped through one
 * by one, the next peeking at the edge; a wide screen keeps the table, built
 * row by row as it comes into view.
 */
function Table({ t, c }: { t: Comparison; c: SciLook }) {
  const { width: W } = useWindowDimensions()
  const inset = useSideInset()
  const { p, clear, y, onLayout } = useInView(0.4, 0.85)
  const rows = [t.columns, ...t.rows]
  const tints = [c.soft, c.lit, c.card]
  const box = useAnimatedStyle(() => ({ opacity: Math.min(p(y.value) * 4, 1) * clear(y.value) }))
  const wide = W - inset * 2 >= 560
  if (!wide) {
    const cols = t.columns.slice(1)
    const cardW = Math.min(W * 0.74, 320)
    return (
      <Animated.View onLayout={onLayout} style={[s.part, box]}>
        <Text style={[rtl, s.label, { color: c.primary }]}>{t.title}</Text>
        <Text style={[rtl, s.swipeHint, { color: c.muted }]}>اسحب للمقارنة بين {cols.length > 2 ? `${toArabicNum(cols.length)} أعمدة` : "العمودين"}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + 12}
          decelerationRate="fast"
          style={{ marginHorizontal: -inset }}
          contentContainerStyle={{ paddingHorizontal: inset, gap: 12 }}
        >
          {cols.map((name, k) => (
            <ColumnCard
              key={k}
              k={k}
              n={cols.length}
              p={p}
              y={y}
              width={cardW}
              c={c}
              tint={tints[k % 3]}
              name={name}
              cells={t.rows.map((r) => ({ label: r[0], value: r[k + 1] }))}
            />
          ))}
        </ScrollView>
      </Animated.View>
    )
  }
  return (
    <Animated.View onLayout={onLayout} style={[s.part, box]}>
      <Text style={[rtl, s.label, { color: c.primary }]}>{t.title}</Text>
      <View style={[s.table, glass(c)]}>
        {rows.map((row, i) => (
          <Row key={i} i={i} n={rows.length} p={p} y={y} head={i === 0} line={c.line}>
            {row.map((cell, j) => (
              <Text
                key={j}
                style={[
                  rtl, s.td,
                  { color: c.text, fontFamily: i === 0 || j === 0 ? SCI_FONTS.uiBold : SCI_FONTS.ui },
                  j > 0 && { backgroundColor: i === 0 ? tints[(j - 1) % 3] : 'transparent' },
                  i === 0 && j > 0 && { color: c.primary },
                ]}
              >
                {cell}
              </Text>
            ))}
          </Row>
        ))}
      </View>
    </Animated.View>
  )
}

function ColumnCard({ k, n, p, y, width, c, tint, name, cells }: {
  k: number; n: number; p: (v: number) => number; y: SharedValue<number>; width: number; c: SciLook
  tint: string; name: string; cells: { label: string; value: string }[]
}) {
  // The cards come in one after another, the first as the table reaches view.
  const a = useAnimatedStyle(() => {
    const v = Math.min(Math.max(p(y.value) * (n + 1) - k, 0), 1)
    return { opacity: v, transform: [{ translateY: (1 - v) * 18 }] }
  })
  return (
    <Animated.View style={[s.colCard, glass(c), { width }, a]} accessible accessibilityLabel={`${name}: ${cells.map((x) => `${x.label} ${x.value}`).join('، ')}`}>
      <View style={[s.colHead, { backgroundColor: tint }]}>
        <Text style={[rtl, s.colName, { color: c.primary }]}>{name}</Text>
        <Text style={[s.kind, { color: c.muted }]}>{toArabicNum(k + 1)} من {toArabicNum(n)}</Text>
      </View>
      {cells.map((x, i) => (
        <View key={i} style={[s.colRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
          <Text style={[rtl, s.kind, { color: c.muted }]}>{x.label}</Text>
          <Text style={[rtl, s.colValue, { color: c.text }]}>{x.value}</Text>
        </View>
      ))}
    </Animated.View>
  )
}

function Row({ i, n, p, y, head, line, children }: {
  i: number; n: number; p: (v: number) => number; y: SharedValue<number>; head: boolean; line: string; children: React.ReactNode
}) {
  const a = useAnimatedStyle(() => {
    const v = Math.min(Math.max(p(y.value) * (n + 1) - i, 0), 1)
    return { opacity: v, transform: [{ translateY: (1 - v) * -14 }] }
  })
  return <Animated.View style={[s.tr, !head && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }, a]}>{children}</Animated.View>
}

/**
 * «وقفة تدبّر» as a breath between lessons: a quiet screen with the
 * question alone at its middle, coming clear as it reaches the middle of the
 * screen and fading as it leaves; room under it to answer, kept on the device.
 */
function Breath({ book, lesson, c }: { book: string; lesson: Lesson; c: SciLook }) {
  const { H } = useContext(ScrollContext)!
  const { near, clear, y, onLayout } = useInView()
  const saved = useSciences((st) => st.books[book]?.reflections[lesson.id] ?? '')
  const setReflection = useSciences((st) => st.setReflection)
  const a = useAnimatedStyle(() => {
    const v = near(y.value)
    return { opacity: (0.2 + 0.8 * v) * clear(y.value), transform: [{ scale: 0.96 + 0.04 * v }] }
  })
  return (
    <Animated.View onLayout={onLayout} style={[s.breath, { minHeight: H * 0.72 }, a]}>
      <View style={[s.diamond, { backgroundColor: c.gold }]} />
      <Text style={[s.breathLabel, { color: c.goldText }]}>وقفة تدبّر</Text>
      <Text style={[s.breathAsk, { color: c.text }]}>{lesson.reflection}</Text>
      <TextInput
        defaultValue={saved}
        onChangeText={(t) => setReflection(book, lesson.id, t)}
        placeholder="اكتب هنا إن شئت… يُحفظ على جهازك"
        placeholderTextColor={c.muted}
        multiline
        accessibilityLabel="إجابتك على وقفة التدبّر"
        style={[rtl, s.input, s.breathInput, glass(c), { color: c.text }]}
      />
    </Animated.View>
  )
}

function Task({ book, lesson, c }: { book: string; lesson: Lesson; c: SciLook }) {
  const done = useSciences((st) => !!st.books[book]?.tasks.includes(lesson.id))
  const toggleTask = useSciences((st) => st.toggleTask)
  return (
    <PressableScale onPress={() => toggleTask(book, lesson.id)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} scaleTo={0.98}>
      <View style={[s.task, { borderColor: done ? c.primary : c.control, backgroundColor: done ? c.soft : c.card }]}>
        <View style={s.checkAt}><DrawnCheck on={done} color={c.primary} ink={c.onPrimary} /></View>
        <View style={s.flex}>
          <Text style={[rtl, s.label, { color: c.primary }]}>مهمة</Text>
          <Text style={[rtl, s.ui, { color: c.text }]}>{lesson.task}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

/** A bought chapter whose text is not on the phone yet: fetch it, once. */
function Download({ entry }: { entry: SciBookEntry }) {
  const { busy, error, start } = useBookDownload(entry.id)
  const router = useRouter()
  const c = useSciLook()
  const insets = useSafeAreaInsets()
  const inset = useSideInset()
  // The book is small: once bought its download is offered at once.
  useEffect(() => {
    start()
  }, [])
  const label = busy ? 'بيتحمّل…' : error ? 'جرّب تاني' : 'حمّل الكتاب'
  return (
    <View style={[s.fill, { backgroundColor: c.bg }]}>
      <GlassBackdrop look={c} />
      <View style={[s.dlTop, { paddingTop: insets.top + 10, paddingHorizontal: inset - 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="رجوع" style={[s.dlClose, glass(c)]}>
          <Icon name="x" size={20} color={c.text} />
        </Pressable>
      </View>
      <View style={[s.dlBody, { paddingHorizontal: inset }]}>
        <View style={[s.dlCard, glass(c)]}>
          <View style={[s.dlMark, { borderColor: c.primary }]}>
            {busy ? <ActivityIndicator color={c.primary} /> : <Icon name={error ? 'download' : 'check'} size={26} color={c.primary} />}
          </View>
          <Text style={[s.dlKicker, { color: c.goldText }]}>{error ? 'التحميل ماكملش' : 'الكتاب بقى بتاعك'}</Text>
          <Text style={[s.dlTitle, { color: c.text }]}>{busy ? 'بنجهّز باقي الأبواب' : 'حمّل باقي الكتاب'}</Text>
          <Text style={[s.dlText, { color: c.muted }]}>
            {error ?? `مرة واحدة بالنت، وبعدها تقرا الـ${toArabicNum(entry.chapters)} باب من «${entry.title}» كلهم من غير نت.`}
          </Text>
        </View>
      </View>
      <View style={[s.dlFoot, { paddingBottom: insets.bottom + 18, paddingHorizontal: inset }]}>
        <SciButton icon="download" label={label} onPress={busy ? () => {} : start} />
      </View>
    </View>
  )
}

/** Text set to both edges, as a printed page, right to left. */
const justify = { writingDirection: 'rtl', textAlign: 'justify' } as const

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  bar: {
    position: 'absolute', alignSelf: 'center', height: 50, borderRadius: 25, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 2,
  },
  barText: { flex: 1, paddingHorizontal: 4 },
  barTitle: { color: '#FFFFFF', fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  barStage: { color: '#B3B4B8', fontFamily: SCI_FONTS.ui, fontSize: 11 },
  barButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  barLine: { position: 'absolute', bottom: 0, start: 0, height: 3, backgroundColor: GOLD },
  lesson: { paddingTop: 40, paddingBottom: 28, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  bigNum: { fontFamily: SCI_FONTS.bodyBold, fontSize: 64, lineHeight: 84, opacity: 0.16 },
  title: { flex: 1, fontFamily: SCI_FONTS.bodyBold, fontSize: 31, lineHeight: 54 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  dividerRule: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerPill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center', gap: 5 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 3.5, borderWidth: 1 },
  dotBox: { width: 7, height: 7, alignItems: 'center', justifyContent: 'center' },
  dotPulse: { position: 'absolute', width: 7, height: 7, borderRadius: 3.5 },
  tail: { position: 'absolute', top: -0.5 },
  tailStart: { start: -10 },
  tailEnd: { end: -10 },
  checkAt: { marginTop: 4 },
  keyCard: { borderRadius: 22, paddingHorizontal: 18, paddingTop: 30, paddingBottom: 22, marginTop: 4 },
  keyQuote: { position: 'absolute', fontFamily: SCI_FONTS.bodyBold, fontSize: 58, lineHeight: 70, opacity: 0.16 },
  keyOpen: { top: -12, start: 12 },
  keyClose: { bottom: -34, end: 12 },
  swipeHint: { fontFamily: SCI_FONTS.ui, fontSize: 12.5, marginBottom: 4 },
  colCard: { borderRadius: 18, overflow: 'hidden' },
  colHead: { paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  colName: { fontFamily: SCI_FONTS.bodyBold, fontSize: 20, lineHeight: 34 },
  colRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  colValue: { fontFamily: SCI_FONTS.uiMedium, fontSize: 15, lineHeight: 25 },
  partTitle: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 },
  diamond: { width: 7, height: 7, transform: [{ rotate: '45deg' }] },
  partText: { fontFamily: SCI_FONTS.uiBold, fontSize: 15 },
  partRule: { flex: 1, height: StyleSheet.hairlineWidth },
  panel: {
    position: 'absolute', end: 12, width: 280, borderRadius: 22, padding: 16, gap: 8,
    backgroundColor: 'rgba(22,27,40,0.94)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  panelLabel: { color: '#C2C3C7', fontFamily: SCI_FONTS.uiBold, fontSize: 12, marginTop: 4 },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelValue: { flex: 1, color: '#FFFFFF', fontFamily: SCI_FONTS.uiBold, fontSize: 17, textAlign: 'center' },
  panelButton: {
    flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  panelButtonOn: { backgroundColor: GOLD, borderColor: GOLD },
  panelButtonText: { color: '#E6E2D8', fontFamily: SCI_FONTS.uiBold, fontSize: 15 },
  panelNote: { color: '#C2C3C7', fontFamily: SCI_FONTS.ui, fontSize: 12, lineHeight: 20, marginTop: 4 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  avatarSpace: { width: 32 },
  avatarText: { fontFamily: SCI_FONTS.bodyBold, fontSize: 16, lineHeight: 26 },
  bubbleCol: { flexShrink: 1, maxWidth: '84%', gap: 4 },
  bubbleNext: { marginTop: -8 },
  part: { gap: 6 },
  label: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  kind: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  ref: { fontFamily: SCI_FONTS.ui, fontSize: 13 },
  refRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  listenText: { fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  choice: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  center: { textAlign: 'center' },
  ui: { fontFamily: SCI_FONTS.ui, fontSize: 15.5, lineHeight: 28 },
  narration: { paddingHorizontal: 12 },
  narrationText: { fontFamily: SCI_FONTS.body, fontSize: 17, lineHeight: 30, textAlign: 'center', writingDirection: 'rtl', fontStyle: 'italic' },
  bubbleRow: { flexDirection: 'row', gap: 8 },
  who: { fontFamily: SCI_FONTS.uiBold, fontSize: 12, paddingHorizontal: 6 },
  bubble: { borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14 },
  bubbleText: { fontFamily: SCI_FONTS.body, fontSize: 19, lineHeight: 34 },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  box: { borderRadius: 18, padding: 16, gap: 8 },
  ayah: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  frame: { borderWidth: 1, borderRadius: 14, paddingVertical: 18, paddingHorizontal: 10, marginTop: 6, marginBottom: 2 },
  frameMark: { position: 'absolute', alignSelf: 'center', width: 10, height: 10, transform: [{ rotate: '45deg' }], borderWidth: 2 },
  frameTop: { top: -6 },
  frameFoot: { bottom: -6 },
  tafsir: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 4 },
  thread: { borderStartWidth: 3, paddingStart: 12, gap: 4 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  td: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, fontSize: 13, lineHeight: 20 },
  breath: { justifyContent: 'center', alignItems: 'center', gap: 14, paddingVertical: 40, marginTop: 20 },
  breathLabel: { fontFamily: SCI_FONTS.uiBold, fontSize: 13, letterSpacing: 0.5 },
  breathAsk: { fontFamily: SCI_FONTS.bodyBold, fontSize: 26, lineHeight: 46, textAlign: 'center', writingDirection: 'rtl', paddingHorizontal: 6 },
  breathInput: { alignSelf: 'stretch', marginTop: 12 },
  tafsirHead: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  tafsirToggle: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  quoteSheet: { position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '80%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 18, gap: 6 },
  quoteHead: { flexDirection: 'row', alignItems: 'center' },
  panelHint: { fontFamily: SCI_FONTS.ui, fontSize: 13 },
  quoteList: { gap: 10, paddingVertical: 10 },
  quoteItem: { borderRadius: 16, padding: 14, gap: 6 },
  quoteText: { fontFamily: SCI_FONTS.body, fontSize: 18, lineHeight: 32 },
  input: { minHeight: 90, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: 'top', fontFamily: SCI_FONTS.body, fontSize: 18, marginTop: 6 },
  task: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  end: { paddingTop: 24 },
  dlTop: { flexDirection: 'row' },
  dlClose: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dlBody: { flex: 1, justifyContent: 'center' },
  dlCard: { borderRadius: 24, paddingHorizontal: 22, paddingVertical: 28, alignItems: 'center', gap: 8, maxWidth: 520, width: '100%', alignSelf: 'center' },
  dlMark: { width: 60, height: 60, borderRadius: 30, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  dlKicker: { fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  dlTitle: { fontFamily: SCI_FONTS.bodyBold, fontSize: 27, lineHeight: 46, textAlign: 'center' },
  dlText: { fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 26, textAlign: 'center', writingDirection: 'rtl' },
  dlFoot: { maxWidth: 560, width: '100%', alignSelf: 'center' },
})
