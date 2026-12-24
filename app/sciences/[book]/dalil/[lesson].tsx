import React, { useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { allLessons, sciEntry } from '@/sciences'
import { useSciBook } from '@/sciences/useBook'
import { interactiveFor, SCI_FONTS, useSciLook, type BuildExercise, type SciLook } from '@/sciences/interactive'
import { EvidenceSheet, GlassBackdrop, SciButton, rtl } from '@/components/sciences/SciParts'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { useSciences } from '@/store/sciences'

type Rect = { x: number; y: number; w: number; h: number }

/**
 * «ابنِ الدليل»: an ayah with an empty place under it, and three meanings.
 * The reader drags one onto the ayah, or taps it. The right one lights the
 * words it is taken from and says how; a wrong one says why it isn't, and
 * the reader tries again with nothing lost. One of the three is true but
 * proved by another text — and opens that text.
 */
export default function BuildScreen() {
  const { book: bookId, lesson: lessonId } = useLocalSearchParams<{ book: string; lesson: string }>()
  const entry = sciEntry(String(bookId))
  const book = useSciBook(String(bookId))
  const ex = interactiveFor(String(bookId)).build[String(lessonId)]
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const lesson = lessons.find((r) => r.lesson.id === lessonId)?.lesson
  if (!entry || !book || !ex || !lesson?.evidence?.[ex.evidence]) {
    return (
      <Screen>
        <ScreenHeader title="ابنِ الدليل" />
        <EmptyState icon="book" title="لا يوجد تمرين لهذا الدرس" />
      </Screen>
    )
  }
  return <Build book={String(bookId)} ex={ex} reference={lesson.evidence[ex.evidence].reference} lessons={lessons.map((r) => r.lesson)} />
}

function Build({ book, ex, reference, lessons }: { book: string; ex: BuildExercise; reference: string; lessons: { id: string; evidence?: import('@/sciences/types').Evidence[] }[] }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const c = useSciLook()
  const night = useSciences((s) => s.night)
  const [pick, setPick] = useState<string | null>(null)
  const [tried, setTried] = useState<string[]>([])
  const [sheet, setSheet] = useState<{ lesson: string; index: number } | null>(null)
  const drop = useRef<ViewInstance>(null)
  const dropRect = useRef<Rect | null>(null)

  const chosen = ex.choices.find((x) => x.id === pick)
  const right = !!chosen?.right
  const choose = (id: string) => {
    if (right) return
    const ch = ex.choices.find((x) => x.id === id)!
    setPick(id)
    if (!ch.right && !tried.includes(id)) setTried([...tried, id])
  }
  const measure = () => drop.current?.measureInWindow((x: number, y: number, w: number, h: number) => { dropRect.current = { x, y, w, h } })
  const sheetLesson = sheet ? lessons.find((l) => l.id === sheet.lesson) : undefined

  return (
    <View style={[s.fill, { backgroundColor: c.bg }]}>
      <GlassBackdrop />
      <StatusBar style={night ? 'light' : 'dark'} />
      <View style={[s.head, { paddingTop: insets.top + 6, borderBottomColor: c.line }]}>
        <SciButton kind="quiet" icon="arrowRight" onPress={() => router.back()} accessibilityLabel="ارجع إلى القراءة" />
        <Text style={[rtl, s.headTitle, { color: c.text }]}>ابنِ الدليل</Text>
      </View>

      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 32 }]} onScrollEndDrag={measure} onMomentumScrollEnd={measure}>
        <Text style={[rtl, s.q, { color: c.primary }]}>على ماذا تدل الآية؟</Text>
        <View style={[s.ayahCard, { backgroundColor: c.card }]}>
          <Text style={[s.ayah, { color: c.ayah }]} accessibilityLabel={ex.words.join(' ')}>
            ﴿
            {ex.words.map((w, i) => (
              <Text key={i} style={right && ex.lit.includes(i) ? { backgroundColor: c.lit } : null}>{w}{i < ex.words.length - 1 ? ' ' : ''}</Text>
            ))}
            ﴾
          </Text>
          <Text style={[s.ref, { color: c.muted }]}>{reference}</Text>
          <View
            ref={drop}
            onLayout={measure}
            accessibilityLiveRegion="polite"
            style={[
              s.drop,
              { borderColor: chosen ? (right ? c.primary : c.wrong) : c.control },
              chosen && right && { backgroundColor: c.primary, borderStyle: 'solid' },
              chosen && !right && { backgroundColor: c.bg, borderStyle: 'solid' },
            ]}
          >
            <Text style={[s.dropText, { color: chosen ? (right ? c.onPrimary : c.text) : c.muted }]}>
              {chosen ? chosen.text : 'ضع المعنى هنا'}
            </Text>
          </View>
        </View>

        {chosen && !right ? (
          <Animated.View entering={FadeIn} style={s.feedback} accessibilityLiveRegion="polite">
            <Text style={[rtl, s.fbTitle, { color: c.wrong }]}>{chosen.elsewhere ? 'معلومة صحيحة، ودليلها غير هذا' : 'ليس هذا ما تدل عليه الآية'}</Text>
            <Text style={[rtl, s.ui, { color: c.text }]}>{chosen.why}</Text>
            {chosen.elsewhere ? (
              <SciButton kind="outline" label="افتح دليلها" onPress={() => setSheet({ lesson: chosen.elsewhere!.lesson, index: chosen.elsewhere!.evidence })} />
            ) : null}
            <Text style={[rtl, s.small, { color: c.muted }]}>جرّب معنى آخر</Text>
          </Animated.View>
        ) : null}

        {right ? (
          <Animated.View entering={FadeIn} style={s.feedback} accessibilityLiveRegion="polite">
            <Text style={[rtl, s.fbTitle, { color: c.primary }]}>أحسنت، هذا ما تدل عليه</Text>
            <Text style={[rtl, s.small, { color: c.text }]}>انظر إلى الكلمات المضيئة في الآية، فمنها أُخذ المعنى.</Text>
            <View style={[s.how, { borderTopColor: c.line }]}>
              <Text style={[rtl, s.fbTitle, { color: c.primary }]}>كيف وصلنا للمعنى؟</Text>
              {ex.how.map((h, i) => (
                <Text key={i} style={[rtl, { color: h.startsWith('[') ? c.muted : c.text, fontFamily: SCI_FONTS.body, fontSize: 19, lineHeight: 36 }]}>{h}</Text>
              ))}
            </View>
            <SciButton label="ارجع إلى القراءة" onPress={() => router.back()} />
          </Animated.View>
        ) : (
          <View style={s.choices}>
            {!chosen ? <Text style={[rtl, s.small, { color: c.muted }]}>اسحب المعنى إلى الآية، أو اضغط عليه</Text> : null}
            {ex.choices.filter((x) => x.id !== pick).map((x) => (
              <Chip key={x.id} text={x.text} c={c} dim={tried.includes(x.id)} onChoose={() => choose(x.id)} dropRect={dropRect} measure={measure} />
            ))}
          </View>
        )}
      </ScrollView>

      <EvidenceSheet
        book={book}
        lessonId={sheet?.lesson ?? ''}
        index={sheet?.index ?? 0}
        e={sheet && sheetLesson?.evidence ? sheetLesson.evidence[sheet.index] : undefined}
        onClose={() => setSheet(null)}
      />
    </View>
  )
}

/** A meaning: dragged onto the ayah, or tapped. */
function Chip({
  text, c, dim, onChoose, dropRect, measure,
}: { text: string; c: SciLook; dim: boolean; onChoose: () => void; dropRect: React.RefObject<Rect | null>; measure: () => void }) {
  const reduced = useReducedMotion()
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const lift = useSharedValue(0)
  const back = () => {
    x.value = reduced ? 0 : withTiming(0, { duration: 200 })
    y.value = reduced ? 0 : withTiming(0, { duration: 200 })
    lift.value = 0
  }
  const pan = Gesture.Pan()
    .minDistance(6)
    .runOnJS(true)
    .onStart(() => { measure(); lift.value = 1 })
    .onUpdate((e) => { x.value = e.translationX; y.value = e.translationY })
    .onEnd((e) => {
      const r = dropRect.current
      const inside = r && e.absoluteX >= r.x && e.absoluteX <= r.x + r.w && e.absoluteY >= r.y - 24 && e.absoluteY <= r.y + r.h + 24
      back()
      if (inside) onChoose()
    })
    .onFinalize(() => { lift.value = 0 })
  const tap = Gesture.Tap().runOnJS(true).onEnd((_e, ok) => { if (ok) onChoose() })
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
    zIndex: lift.value ? 10 : 1,
    elevation: lift.value ? 8 : 0,
  }))
  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <Animated.View
        style={[s.chip, { backgroundColor: c.card, borderColor: c.control, opacity: dim ? 0.6 : 1 }, style]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityHint="يضع هذا المعنى تحت الآية"
        onAccessibilityTap={onChoose}
      >
        <Text style={[rtl, s.chipText, { color: c.text }]}>{text}</Text>
        <Text style={[s.grip, { color: c.muted }]}>⋮⋮</Text>
      </Animated.View>
    </GestureDetector>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  headTitle: { flex: 1, fontFamily: SCI_FONTS.uiBold, fontSize: 16 },
  body: { paddingHorizontal: 20, paddingTop: 18, gap: 16 },
  q: { fontFamily: SCI_FONTS.bodyBold, fontSize: 28, lineHeight: 48 },
  ayahCard: { borderRadius: 20, padding: 18, gap: 10 },
  ayah: { fontFamily: SCI_FONTS.quran, fontSize: 25, lineHeight: 54, textAlign: 'center', writingDirection: 'rtl' },
  ref: { fontFamily: SCI_FONTS.ui, fontSize: 13, textAlign: 'center' },
  drop: { minHeight: 64, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', padding: 12, marginTop: 6 },
  dropText: { fontFamily: SCI_FONTS.uiBold, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  feedback: { gap: 10 },
  fbTitle: { fontFamily: SCI_FONTS.uiBold, fontSize: 15 },
  how: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  ui: { fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 27 },
  small: { fontFamily: SCI_FONTS.ui, fontSize: 13, lineHeight: 22 },
  choices: { gap: 10 },
  chip: { minHeight: 56, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  chipText: { flex: 1, fontFamily: SCI_FONTS.uiMedium, fontSize: 15, lineHeight: 25 },
  grip: { fontSize: 14, letterSpacing: -3 },
})
