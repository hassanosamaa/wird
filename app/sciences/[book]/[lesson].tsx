import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { allLessons, sciEntry, toArabicNum, type SciBookEntry } from '@/sciences'
import { useBookDownload, useSciBook } from '@/sciences/useBook'
import type { Comparison, Lesson } from '@/sciences/types'
import { interactiveFor, SCI_FONTS, splitLinks, useSciLook, type SciLook } from '@/sciences/interactive'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { EvidenceCard, EvidenceSheet, SciButton, rtl } from '@/components/sciences/SciParts'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { FONT_MAX, FONT_MIN, useChapterOpen, useSciences } from '@/store/sciences'

const LAYERS = ['المتن', 'الشرح', 'الدليل'] as const

/**
 * One idea of a «علوم شرعية» book — a lesson — read in three layers of the
 * same idea: «المتن», «الشرح» and «الدليل». The chapter's lessons are
 * tabs at the top; under them a tap on a layer's name or a sideways swipe
 * moves between layers: right for the next, left for the one before.
 * Underlined words in «المتن» open their evidence in a sheet. At the foot,
 * the next lesson — or, after the last, the next chapter. Every text is the
 * book's, unchanged.
 */
export default function SciIdeaScreen() {
  const router = useRouter()
  const { book: bookId, lesson: lessonId } = useLocalSearchParams<{ book: string; lesson: string }>()
  const entry = sciEntry(String(bookId))
  const book = useSciBook(String(bookId))
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const ref = lessons.find((r) => r.lesson.id === lessonId)
  const isOpen = useChapterOpen(String(bookId))
  const c = useSciLook()

  if (!entry || !book || !ref) {
    return (
      <Screen>
        <ScreenHeader title="درس" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الدرس" />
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
  return <Idea key={ref.lesson.id} entry={entry} lesson={ref.lesson} chapterId={chapter.id} />
}

function Idea({ entry, lesson, chapterId }: { entry: SciBookEntry; lesson: Lesson; chapterId: string }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const c = useSciLook()
  const reduced = useReducedMotion()
  const book = useSciBook(entry.id)!
  const chapter = book.chapters.find((x) => x.id === chapterId)!
  const at = chapter.lessons.findIndex((l) => l.id === lesson.id)
  const n = chapter.lessons.length
  const last = at === n - 1
  const extra = interactiveFor(entry.id)

  const store = useSciences()
  const night = store.night
  const fs = store.fontPx
  const progress = store.books[entry.id]
  const [layer, setLayerState] = useState(progress?.last === lesson.id ? progress?.layer ?? 0 : 0)
  const [sheet, setSheet] = useState<number | null>(null)
  const scroll = useRef<ScrollViewInstance>(null)

  useEffect(() => { store.open(entry.id, lesson.id) }, [lesson.id])

  const setLayer = (l: number) => {
    if (l < 0 || l > 2 || l === layer) return
    setLayerState(l)
    store.setLayer(entry.id, l)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }

  // The swipe: sideways only, so the page still scrolls up and down.
  const tx = useSharedValue(0)
  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-14, 14])
    .runOnJS(true)
    .onUpdate((e) => { if (!reduced) tx.value = Math.max(-140, Math.min(140, e.translationX)) })
    .onEnd((e) => {
      if (e.translationX > 70) setLayer(layer + 1)
      else if (e.translationX < -70) setLayer(layer - 1)
      tx.value = reduced ? 0 : withTiming(0, { duration: 180 })
    })
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
    opacity: 1 - Math.min(Math.abs(tx.value) / 400, 0.35),
  }))

  const isOpen = useChapterOpen(entry.id)
  const [locked, setLocked] = useState<string | null>(null)
  const ci = book.chapters.findIndex((x) => x.id === chapter.id)
  const nextChapter = book.chapters[ci + 1]
  /** Another lesson of this chapter, in place. */
  const toLesson = (id: string) => {
    if (id === lesson.id) return
    store.finish(entry.id, lesson.id)
    router.setParams({ lesson: id })
  }
  const goNext = () => {
    store.finish(entry.id, lesson.id)
    if (!last) return router.setParams({ lesson: chapter.lessons[at + 1].id })
    if (!nextChapter) return router.back()
    if (!isOpen(nextChapter.order)) return setLocked(nextChapter.title)
    const started = nextChapter.lessons.some((l) => progress?.done.includes(l.id))
    router.replace(
      (nextChapter.journey && !started
        ? `/sciences/${entry.id}/journey?chapter=${nextChapter.id}`
        : `/sciences/${entry.id}/${nextChapter.lessons[0].id}`) as never,
    )
  }
  const evidence = lesson.evidence ?? []
  const build = extra.build[lesson.id]
  const done = (at + (layer + 1) / 3) / n

  return (
    <View style={[s.fill, { backgroundColor: c.bg }]}>
      <StatusBar style={night ? 'light' : 'dark'} />
      {/* ─── head: the lesson, where in it, the size, the night ─── */}
      <View style={[s.head, { paddingTop: insets.top + 6, borderBottomColor: c.line }]}>
        <View style={s.headRow}>
          <View style={s.headText}>
            <Text style={[rtl, s.headTitle, { color: c.text }]} numberOfLines={1}>{lesson.title}</Text>
            <Text style={[rtl, s.headMeta, { color: c.muted }]} numberOfLines={1}>
              الباب {toArabicNum(chapter.order)}: {chapter.title}
            </Text>
          </View>
          <HeadButton label="أ" small c={c} onPress={() => store.setFontPx(fs - 2)} disabled={fs <= FONT_MIN} a11y="تصغير الخط" />
          <HeadButton label="أ" c={c} onPress={() => store.setFontPx(fs + 2)} disabled={fs >= FONT_MAX} a11y="تكبير الخط" />
          <PressableScale onPress={() => store.setNight(!night)} accessibilityLabel={night ? 'الوضع النهاري' : 'الوضع الليلي'} accessibilityState={{ selected: night }}>
            <View style={[s.round, { backgroundColor: c.card }]}>
              <Icon name={night ? 'sun' : 'moon'} size={20} color={c.text} />
            </View>
          </PressableScale>
        </View>
        <View style={[s.track, { backgroundColor: c.line }]}>
          <View style={[s.trackFill, { width: `${Math.round(done * 100)}%`, backgroundColor: c.primary }]} />
        </View>
        {/* The chapter's lessons, each a tab. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.lessons} accessibilityRole="tablist">
          {chapter.lessons.map((l, i) => {
            const on = l.id === lesson.id
            return (
              <PressableScale key={l.id} onPress={() => toLesson(l.id)} haptic={null} scaleTo={0.98} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <View style={[s.lessonTab, { borderColor: on ? c.primary : c.line }, on && { backgroundColor: c.soft }]}>
                  <Text style={[s.lessonNum, { color: on ? c.primary : c.muted }]}>{toArabicNum(i + 1)}</Text>
                  <Text style={[s.lessonText, { color: on ? c.primary : c.text }]} numberOfLines={1}>{l.title}</Text>
                </View>
              </PressableScale>
            )
          })}
        </ScrollView>
        <View style={[s.tabs, { backgroundColor: c.card }]} accessibilityRole="tablist">
          {LAYERS.map((l, i) => (
            <PressableScale key={l} onPress={() => setLayer(i)} haptic={null} scaleTo={0.98} accessibilityRole="tab" accessibilityState={{ selected: i === layer }} style={s.tabWrap}>
              <View style={[s.tab, i === layer && { backgroundColor: c.primary }]}>
                <Text style={[s.tabText, { color: i === layer ? c.onPrimary : c.text }]}>{l}</Text>
              </View>
            </PressableScale>
          ))}
        </View>
      </View>

      {/* ─── the layer ─── */}
      <GestureDetector gesture={swipe}>
        <Animated.View style={[s.fill, slide]}>
          <ScrollView ref={scroll} contentContainerStyle={s.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Animated.View key={layer} entering={reduced ? undefined : FadeIn.duration(220)} style={s.layer}>
              <Text style={[rtl, s.title, { color: c.primary }]}>{lesson.title}</Text>
              {layer === 0 ? (
                <Matn lesson={lesson} fs={fs} c={c} links={extra.links[lesson.id]} onEvidence={setSheet} book={entry.id} />
              ) : layer === 1 ? (
                <Sharh lesson={lesson} fs={fs} c={c} book={entry.id} />
              ) : (
                <>
                  {evidence.length ? (
                    evidence.map((e, i) => (
                      <EvidenceCard key={i} e={e} meaning={extra.meanings[`${lesson.id}#${i}`]} onOpen={() => setSheet(i)} />
                    ))
                  ) : (
                    <Text style={[rtl, s.small, { color: c.muted }]}>لا يذكر الكتاب دليلًا لهذه الفكرة.</Text>
                  )}
                  {build ? (
                    <SciButton kind="outline" label="ابنِ الدليل بنفسك" onPress={() => router.push(`/sciences/${entry.id}/dalil/${lesson.id}` as never)} />
                  ) : null}
                </>
              )}
              {lesson.thread && layer === 2 ? (
                <View style={[s.thread, { borderStartColor: c.gold }]}>
                  <Text style={[rtl, s.label, { color: c.muted }]}>الخيط</Text>
                  <Text style={[rtl, s.ui, { color: c.text }]}>{lesson.thread}</Text>
                </View>
              ) : null}
              <Text style={[s.hint, { color: c.muted }]}>
                {layer < 2 ? `اسحب يمينًا إلى ${LAYERS[layer + 1]}` : 'اسحب يسارًا للرجوع'}
              </Text>
            </Animated.View>
          </ScrollView>
        </Animated.View>
      </GestureDetector>

      {/* ─── the foot: how it was left, then the next idea ─── */}
      <View style={[s.foot, { paddingBottom: insets.bottom + 12, borderTopColor: c.line, backgroundColor: c.bg }]}>
        <SciButton
          label={!last ? `التالي: ${chapter.lessons[at + 1].title}` : nextChapter ? `الباب التالي: ${nextChapter.title}` : 'أتممت الكتاب'}
          onPress={goNext}
        />
      </View>

      <BuyBookSheet entry={entry} chapter={locked} onClose={() => setLocked(null)} />
      <EvidenceSheet
        book={entry.id}
        lessonId={lesson.id}
        index={sheet ?? 0}
        e={sheet === null ? undefined : evidence[sheet]}
        onClose={() => setSheet(null)}
      />
    </View>
  )
}

function HeadButton({ label, small, c, onPress, disabled, a11y }: { label: string; small?: boolean; c: SciLook; onPress: () => void; disabled: boolean; a11y: string }) {
  return (
    <PressableScale onPress={disabled ? undefined : onPress} accessibilityLabel={a11y} accessibilityState={{ disabled }}>
      <View style={[s.round, disabled && { opacity: 0.35 }]}>
        <Text style={{ color: c.text, fontFamily: SCI_FONTS.bodyBold, fontSize: small ? 15 : 21 }}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/* ───────────────────────────── المتن ───────────────────────────── */

function Matn({
  lesson, fs, c, links, onEvidence, book,
}: { lesson: Lesson; fs: number; c: SciLook; links?: { text: string; evidence: number }[]; onEvidence: (i: number) => void; book: string }) {
  const body = { fontFamily: SCI_FONTS.body, fontSize: fs, lineHeight: Math.round(fs * 1.95), color: c.text }
  const main = lesson.simple ?? lesson.story?.join('\n') ?? ''
  return (
    <>
      <Text selectable style={[rtl, body]}>
        {splitLinks(main, links).map((p, i) =>
          p.evidence === undefined ? (
            p.text
          ) : (
            <Text
              key={i}
              onPress={() => onEvidence(p.evidence!)}
              accessibilityRole="link"
              accessibilityHint="يفتح الدليل"
              style={{ textDecorationLine: 'underline', textDecorationColor: c.primary, color: c.primary }}
            >
              {p.text}
            </Text>
          ),
        )}
      </Text>
      {lesson.example ? (
        <View style={s.part}>
          <Text style={[rtl, s.label, { color: c.primary }]}>مثال من الحياة</Text>
          <Text selectable style={[rtl, body, { fontSize: fs - 2, lineHeight: Math.round((fs - 2) * 1.95) }]}>{lesson.example}</Text>
        </View>
      ) : null}
      {lesson.reflection ? <Pause book={book} lesson={lesson} c={c} /> : null}
    </>
  )
}

/** «وقفة تدبّر»: the question, and room to answer it, kept on the device. */
function Pause({ book, lesson, c }: { book: string; lesson: Lesson; c: SciLook }) {
  const saved = useSciences((st) => st.books[book]?.reflections[lesson.id] ?? '')
  const setReflection = useSciences((st) => st.setReflection)
  return (
    <View style={[s.pause, { borderTopColor: c.line }]}>
      <Text style={[rtl, s.label, { color: c.primary }]}>وقفة تدبّر</Text>
      <Text style={[rtl, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: 21, lineHeight: 38 }]}>{lesson.reflection}</Text>
      <TextInput
        defaultValue={saved}
        onChangeText={(t) => setReflection(book, lesson.id, t)}
        placeholder="اكتب هنا إن شئت… يُحفظ على جهازك"
        placeholderTextColor={c.muted}
        multiline
        accessibilityLabel="إجابتك على وقفة التدبّر"
        style={[rtl, s.input, { borderColor: c.control, color: c.text }]}
      />
    </View>
  )
}

/* ───────────────────────────── الشرح ───────────────────────────── */

function Sharh({ lesson, fs, c, book }: { lesson: Lesson; fs: number; c: SciLook; book: string }) {
  const size = Math.max(fs - 4, 17)
  const body = { fontFamily: SCI_FONTS.body, fontSize: size, lineHeight: Math.round(size * 1.9), color: c.text }
  return (
    <>
      {lesson.story?.length ? (
        <View style={[s.box, { backgroundColor: c.card }]}>
          <Text style={[rtl, s.label, { color: c.muted }]}>القصة</Text>
          {lesson.story.map((line, i) => <Text key={i} selectable style={[rtl, body]}>{line}</Text>)}
        </View>
      ) : null}
      {lesson.explanation?.map((p, i) => <Text key={i} selectable style={[rtl, body]}>{p}</Text>)}
      {lesson.misconception ? (
        <View style={[s.box, { backgroundColor: c.card }]}>
          <Text style={[rtl, s.label, { color: c.wrong }]}>خطأ شائع</Text>
          <Text style={[rtl, body, { textDecorationLine: 'line-through', textDecorationColor: c.muted }]}>{lesson.misconception.wrong}</Text>
          <Text style={[rtl, s.label, { color: c.primary }]}>والصحيح</Text>
          <Text style={[rtl, body]}>{lesson.misconception.right}</Text>
        </View>
      ) : null}
      {lesson.comparison ? <Table t={lesson.comparison} c={c} /> : null}
      {lesson.deeper ? (
        <View style={[s.thread, { borderStartColor: c.primary }]}>
          <Text style={[rtl, s.label, { color: c.primary }]}>تعمق أكثر</Text>
          <Text selectable style={[rtl, body]}>{lesson.deeper}</Text>
        </View>
      ) : null}
      {lesson.task ? <Task book={book} lesson={lesson} c={c} /> : null}
    </>
  )
}

function Table({ t, c }: { t: Comparison; c: SciLook }) {
  return (
    <View style={s.part}>
      <Text style={[rtl, s.label, { color: c.muted }]}>{t.title}</Text>
      <View style={[s.table, { borderColor: c.line }]}>
        {[t.columns, ...t.rows].map((row, i) => (
          <View key={i} style={[s.tr, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }, i === 0 && { backgroundColor: c.card }]}>
            {row.map((cell, j) => (
              <Text key={j} style={[rtl, s.td, { color: c.text, fontFamily: i === 0 || j === 0 ? SCI_FONTS.uiBold : SCI_FONTS.ui }]}>{cell}</Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  )
}

function Task({ book, lesson, c }: { book: string; lesson: Lesson; c: SciLook }) {
  const done = useSciences((st) => !!st.books[book]?.tasks.includes(lesson.id))
  const toggleTask = useSciences((st) => st.toggleTask)
  return (
    <PressableScale onPress={() => toggleTask(book, lesson.id)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} scaleTo={0.98}>
      <View style={[s.task, { borderColor: done ? c.primary : c.control }]}>
        <View style={[s.check, { borderColor: c.primary, backgroundColor: done ? c.primary : 'transparent' }]}>
          {done ? <Icon name="check" size={15} color={c.onPrimary} /> : null}
        </View>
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
  const c = useSciLook()
  const insets = useSafeAreaInsets()
  return (
    <View style={[s.fill, s.download, { backgroundColor: c.bg, paddingTop: insets.top + 80 }]}>
      <Text style={[rtl, s.title, { color: c.primary }]}>حمّل باقي الكتاب</Text>
      <Text style={[rtl, s.ui, { color: c.text }]}>
        {error ?? `الكتاب بتاعك. حمّل باقي أبوابه مرة واحدة بالنت، وبعدها تقرا «${entry.title}» كله من غير نت.`}
      </Text>
      <SciButton icon="download" label={busy ? 'بيتحمّل…' : error ? 'جرّب تاني' : 'حمّل الكتاب'} onPress={busy ? () => {} : start} />
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  head: { paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10, paddingBottom: 12 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headText: { flex: 1, gap: 2 },
  headTitle: { fontFamily: SCI_FONTS.uiBold, fontSize: 16 },
  headMeta: { fontFamily: SCI_FONTS.ui, fontSize: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, borderRadius: 2, overflow: 'hidden' },
  trackFill: { height: 3, borderRadius: 2 },
  tabs: { flexDirection: 'row', borderRadius: 24, padding: 4, gap: 4 },
  tabWrap: { flex: 1 },
  tab: { minHeight: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  body: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 40 },
  layer: { gap: 18 },
  title: { fontFamily: SCI_FONTS.bodyBold, fontSize: 28, lineHeight: 48 },
  part: { gap: 6 },
  label: { fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  ui: { fontFamily: SCI_FONTS.ui, fontSize: 16, lineHeight: 29 },
  small: { fontFamily: SCI_FONTS.ui, fontSize: 14, lineHeight: 24 },
  pause: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16, gap: 6 },
  input: { minHeight: 90, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: 'top', fontFamily: SCI_FONTS.body, fontSize: 18, marginTop: 6 },
  box: { borderRadius: 18, padding: 16, gap: 6 },
  thread: { borderStartWidth: 3, paddingStart: 12, gap: 4 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  td: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, fontSize: 13, lineHeight: 20 },
  task: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  hint: { fontFamily: SCI_FONTS.ui, fontSize: 12, textAlign: 'center', marginTop: 4 },
  foot: { paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  lessons: { gap: 8 },
  lessonTab: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 260 },
  lessonNum: { fontFamily: SCI_FONTS.uiBold, fontSize: 13 },
  lessonText: { fontFamily: SCI_FONTS.uiBold, fontSize: 14, flexShrink: 1 },
  download: { paddingHorizontal: 24, gap: 18 },
})
