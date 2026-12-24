import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated'
import type { Chapter, MindNode, QuizItem, SciBook } from '@/sciences/types'
import { useSciences } from '@/store/sciences'
import { Icon } from '@/components/Icons'
import { toArabicNum } from '@/sciences'
import { glass, SCI_FONTS, type SciLook } from '@/sciences/interactive'
import { rtl } from '@/components/sciences/SciParts'
import { Reveal, Section, useInView, useSideInset } from '@/components/sciences/Scroll'

/*
 * The chapter's close, read by scrolling like the rest of it: its mind map
 * growing branch by branch, its takeaways and questions to look back on,
 * and the thread that ties it to the other chapters. All the book's text.
 */

/* ───────────── the close's heading ───────────── */

/** A section of the close: on the faint band, its text kept to the reading width. */
function Band({ c, style, children }: { c: SciLook; style?: object; children: React.ReactNode }) {
  const inset = useSideInset()
  return <Section style={[s.section, { paddingHorizontal: inset, backgroundColor: c.band }, style]}>{children}</Section>
}

/** «ختام الباب»: where the lessons end and the look back begins. */
export function CloseHead({ c }: { c: SciLook }) {
  return (
    <Band c={c} style={[s.closeHead, { borderTopColor: c.line }]}>
      <Reveal style={s.closeRow}>
        <View style={[s.closeRule, { backgroundColor: c.gold }]} />
        <Text style={[s.closeTitle, { color: c.primary }]}>ختام الباب</Text>
        <View style={[s.closeRule, { backgroundColor: c.gold }]} />
      </Reveal>
      <Reveal><Text style={[s.closeSub, { color: c.muted }]}>خريطته، وخلاصته، وأسئلته، وما يربطه بغيره</Text></Reveal>
    </Band>
  )
}

/* ───────────── the mind map ───────────── */

/** The chapter's map: the root, then each branch drawn down the trunk with its leaves coming in one by one. */
export function MindMap({ map, c }: { map: MindNode; c: SciLook }) {
  const branches = map.children ?? []
  if (!branches.length) return null
  return (
    <Band c={c}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>خريطة الباب</Text></Reveal>
      <Reveal style={s.rootRow}>
        <View style={[s.root, { backgroundColor: c.primary }]}>
          <Text style={[s.rootText, { color: c.onPrimary }]}>{map.label}</Text>
        </View>
      </Reveal>
      {branches.map((b, i) => <Branch key={i} node={b} c={c} last={i === branches.length - 1} />)}
    </Band>
  )
}

function Branch({ node, c, last }: { node: MindNode; c: SciLook; last: boolean }) {
  const { p, y, onLayout } = useInView(0.3, 0.85)
  const leaves = node.children ?? []
  const trunk = useAnimatedStyle(() => ({ transform: [{ scaleY: p(y.value) }] }))
  const head = useAnimatedStyle(() => {
    const v = Math.min(p(y.value) * 3, 1)
    return { opacity: v, transform: [{ translateX: (1 - v) * 24 }] }
  })
  return (
    <Animated.View onLayout={onLayout} style={s.branch}>
      {/* The trunk down the start side, drawn as the branch comes into view. */}
      <View style={s.trunkBox}>
        <Animated.View style={[s.trunk, { backgroundColor: c.gold, bottom: last ? '70%' : 0 }, trunk]} />
        <View style={[s.knot, { backgroundColor: c.gold }]} />
      </View>
      <View style={s.flex}>
        <Animated.View style={head}>
          <Text style={[rtl, s.branchText, { color: c.text }]}>{node.label}</Text>
        </Animated.View>
        <View style={s.leaves}>
          {leaves.map((l, i) => <Leaf key={i} text={l.label} i={i} n={leaves.length} p={p} y={y} c={c} />)}
        </View>
      </View>
    </Animated.View>
  )
}

function Leaf({ text, i, n, p, y, c }: {
  text: string; i: number; n: number; p: (v: number) => number; y: { value: number }; c: SciLook
}) {
  const a = useAnimatedStyle(() => {
    const v = Math.min(Math.max(p(y.value) * (n + 2) - 1 - i, 0), 1)
    return { opacity: v, transform: [{ scale: 0.85 + 0.15 * v }] }
  })
  return (
    <Animated.View style={[s.leaf, glass(c), a]}>
      <Text style={[s.leafText, { color: c.text }]}>{text}</Text>
    </Animated.View>
  )
}

/* ───────────── look back before going on ───────────── */

/** «راجع قبل ما تكمل»: the takeaways, then the chapter's questions as cards turned to read their answers. */
export function LookBack({ chapter, c, fs }: { chapter: Chapter; c: SciLook; fs: number }) {
  const takeaways = chapter.takeaways ?? []
  const faq = chapter.faq ?? []
  if (!takeaways.length && !faq.length) return null
  return (
    <Band c={c}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>راجع قبل ما تكمل</Text></Reveal>
      {takeaways.map((t, i) => (
        <Reveal key={i} from="start" style={s.takeaway}>
          <Text style={[s.num, { color: c.goldText }]}>{toArabicNum(i + 1)}</Text>
          <Text style={[rtl, s.flex, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: fs - 4, lineHeight: Math.round((fs - 4) * 1.8) }]}>{t}</Text>
        </Reveal>
      ))}
      {faq.length ? <Reveal><Text style={[rtl, s.hint, { color: c.muted }]}>أسئلة الباب: اقرأ السؤال وفكّر، ثم اقلب الكارت.</Text></Reveal> : null}
      {faq.map((q, i) => <Reveal key={i}><Card q={q.question} a={q.answer} c={c} /></Reveal>)}
    </Band>
  )
}

/** A card turned over: the question, and on its back the book's answer. */
function Card({ q, a, c }: { q: string; a: string; c: SciLook }) {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const turn = useSharedValue(0)
  const flip = () => {
    if (reduced) return setOpen(!open)
    // Turned edge-on, the face changes, then it turns back to the reader.
    turn.value = withTiming(90, { duration: 140 }, (done) => {
      if (!done) return
      runOnJS(setOpen)(!open)
      turn.value = withTiming(0, { duration: 160 })
    })
  }
  const style = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${turn.value}deg` }] }))
  return (
    <Pressable
      onPress={flip}
      accessibilityRole="button"
      accessibilityLabel={open ? `${q}. الجواب: ${a}` : q}
      accessibilityHint={open ? 'يرجع للسؤال' : 'يقلب الكارت للجواب'}
    >
      <Animated.View style={[s.card, glass(c), open && { backgroundColor: c.soft, borderColor: c.primary }, style]}>
        <Text style={[rtl, s.kind, { color: open ? c.primary : c.goldText }]}>{open ? 'الجواب' : 'سؤال'}</Text>
        <Text style={[rtl, open ? s.answer : s.question, { color: c.text }]}>{open ? a : q}</Text>
        <Text style={[s.turn, { color: c.muted }]}>{open ? 'اقلب للسؤال' : 'اقلب للجواب'}</Text>
      </Animated.View>
    </Pressable>
  )
}

/* ───────────── test yourself ───────────── */

/**
 * «اختبر نفسك»: the chapter's own questions. A choice shows the right
 * answer and the book's explanation; nothing is counted or kept.
 */
export function TestYourself({ chapter, c }: { chapter: Chapter; c: SciLook }) {
  const quiz = chapter.quiz ?? []
  if (!quiz.length) return null
  return (
    <Band c={c}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>اختبر نفسك</Text></Reveal>
      {quiz.map((q, i) => <Reveal key={q.id}><Question q={q} n={i + 1} c={c} /></Reveal>)}
    </Band>
  )
}

function Question({ q, n, c }: { q: QuizItem; n: number; c: SciLook }) {
  const [picked, setPicked] = useState<number | null>(null)
  const shown = picked !== null
  return (
    <View style={[s.card, glass(c)]}>
      <Text style={[rtl, s.kind, { color: c.goldText }]}>سؤال {toArabicNum(n)}</Text>
      <Text style={[rtl, s.question, { color: c.text }]}>{q.question}</Text>
      {q.options.map((o, i) => {
        const right = i === q.correctIndex
        const mine = picked === i
        return (
          <Pressable
            key={i}
            disabled={shown}
            onPress={() => setPicked(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: mine, disabled: shown }}
            accessibilityLabel={shown ? `${o}${right ? '، الإجابة الصحيحة' : mine ? '، اختيارك' : ''}` : o}
            style={[
              s.option,
              { borderColor: c.control, backgroundColor: c.card },
              shown && right && { borderColor: c.primary, backgroundColor: c.soft, borderWidth: 2 },
              shown && mine && !right && { borderColor: c.wrong },
              shown && !right && !mine && { opacity: 0.55 },
            ]}
          >
            <Text style={[rtl, s.optionText, { color: c.text }]}>{o}</Text>
            {shown && right ? <Text style={[s.kind, { color: c.primary }]}>الصحيح</Text> : null}
            {shown && mine && !right ? <Text style={[s.kind, { color: c.wrong }]}>اختيارك</Text> : null}
          </Pressable>
        )
      })}
      {shown && q.explanation ? <Text style={[rtl, s.why, s.start, { color: c.text }]}>{q.explanation}</Text> : null}
      {shown ? (
        <Pressable onPress={() => setPicked(null)} accessibilityRole="button" style={s.again}>
          <Text style={[s.againText, { color: c.primary }]}>جرّب تاني</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/* ───────────── put it into practice ───────────── */

/** «طبّقها»: the chapter's practice, each ticked when done and kept on the phone. */
export function Practice({ book, chapter, c }: { book: string; chapter: Chapter; c: SciLook }) {
  const items = chapter.practice ?? []
  const ticked = useSciences((st) => st.books[book]?.practice)
  if (!items.length) return null
  return (
    <Band c={c}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>طبّقها</Text></Reveal>
      {items.map((t, i) => {
        const key = `${chapter.id}#${i}`
        const done = !!ticked?.includes(key)
        return (
          <Reveal key={key}>
            <Pressable
              onPress={() => useSciences.getState().togglePractice(book, key)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              style={[s.practice, glass(c), done && { borderColor: c.primary, backgroundColor: c.soft }]}
            >
              <View style={[s.check, { borderColor: c.primary, backgroundColor: done ? c.primary : 'transparent' }]}>
                {done ? <Icon name="check" size={15} color={c.onPrimary} /> : null}
              </View>
              <Text style={[rtl, s.flex, s.optionText, { color: c.text }]}>{t}</Text>
            </Pressable>
          </Reveal>
        )
      })}
    </Band>
  )
}

/* ───────────── the thread between chapters ───────────── */

/**
 * «الخيط بين الأبواب»: how this chapter leads to others and others to it,
 * as the book draws it — each link a line from chapter to chapter with its
 * word on it and its sentence below. A linked chapter opens on a tap.
 */
export function Threads({ book, chapter, c, onOpen }: {
  book: SciBook; chapter: Chapter; c: SciLook; onOpen: (target: Chapter) => void
}) {
  const links = (book.relations ?? []).filter((r) => r.from === chapter.id || r.to === chapter.id)
  if (!links.length) return null
  const byId = (id: string) => book.chapters.find((x) => x.id === id)
  return (
    <Band c={c}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>الخيط بين الأبواب</Text></Reveal>
      {links.map((r) => {
        const from = byId(r.from)
        const to = byId(r.to)
        if (!from || !to) return null
        return <Link key={r.id} from={from} to={to} here={chapter.id} word={r.label} why={r.explanation} c={c} onOpen={onOpen} />
      })}
    </Band>
  )
}

function Link({ from, to, here, word, why, c, onOpen }: {
  from: Chapter; to: Chapter; here: string; word: string; why?: string; c: SciLook; onOpen: (t: Chapter) => void
}) {
  const { p, y, onLayout } = useInView(0.3, 0.85)
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: p(y.value) }] }))
  const fade = useAnimatedStyle(() => ({ opacity: p(y.value) }))
  const node = (ch: Chapter) => {
    const isHere = ch.id === here
    return (
      <Pressable
        disabled={isHere}
        onPress={() => onOpen(ch)}
        accessibilityRole={isHere ? 'text' : 'button'}
        accessibilityLabel={`الباب ${toArabicNum(ch.order)}: ${ch.title}`}
        style={[s.node, isHere ? { backgroundColor: c.primary } : glass(c)]}
      >
        <Text style={[s.nodeNum, { color: isHere ? c.onPrimary : c.goldText }]}>الباب {toArabicNum(ch.order)}</Text>
        <Text style={[s.nodeText, { color: isHere ? c.onPrimary : c.text }]} numberOfLines={2}>{ch.title}</Text>
      </Pressable>
    )
  }
  return (
    <Animated.View onLayout={onLayout} style={[s.link, fade]}>
      <View style={s.linkRow}>
        {node(from)}
        <View style={s.wire}>
          <Text style={[s.word, { color: c.primary }]}>{word}</Text>
          <Animated.View style={[s.wireLine, { backgroundColor: c.gold }, line]} />
        </View>
        {node(to)}
      </View>
      {why ? <Text style={[rtl, s.why, { color: c.muted }]}>{why}</Text> : null}
    </Animated.View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  section: { paddingVertical: 28, gap: 14 },
  label: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  kind: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  hint: { fontFamily: SCI_FONTS.ui, fontSize: 13.5, lineHeight: 24 },
  closeHead: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 40, paddingBottom: 8, gap: 6 },
  closeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  closeRule: { flex: 1, height: 1, opacity: 0.6 },
  closeTitle: { fontFamily: SCI_FONTS.bodyBold, fontSize: 26, lineHeight: 44, textAlign: 'center' },
  closeSub: { fontFamily: SCI_FONTS.ui, fontSize: 13.5, lineHeight: 22, textAlign: 'center' },
  rootRow: { alignItems: 'center' },
  root: { borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10 },
  rootText: { fontFamily: SCI_FONTS.bodyBold, fontSize: 22, lineHeight: 36 },
  branch: { flexDirection: 'row', gap: 12, minHeight: 64 },
  trunkBox: { width: 14, alignItems: 'center' },
  trunk: { position: 'absolute', top: 0, width: 2, transformOrigin: 'top' },
  knot: { width: 12, height: 12, borderRadius: 6, marginTop: 14 },
  branchText: { fontFamily: SCI_FONTS.bodyBold, fontSize: 20, lineHeight: 38 },
  leaves: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 14 },
  leaf: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 6 },
  leafText: { fontFamily: SCI_FONTS.uiMedium, fontSize: 14 },
  takeaway: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { fontFamily: SCI_FONTS.bodyBold, fontSize: 22, lineHeight: 36, minWidth: 18 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8, minHeight: 120 },
  question: { fontFamily: SCI_FONTS.bodyBold, fontSize: 19, lineHeight: 34 },
  answer: { fontFamily: SCI_FONTS.body, fontSize: 17, lineHeight: 31 },
  turn: { fontFamily: SCI_FONTS.ui, fontSize: 12, textAlign: 'center' },
  link: { gap: 8 },
  linkRow: { flexDirection: 'row', alignItems: 'center' },
  node: { flex: 1, minHeight: 64, borderRadius: 14, padding: 10, justifyContent: 'center' },
  nodeNum: { fontFamily: SCI_FONTS.uiBold, fontSize: 11, textAlign: 'center' },
  nodeText: { fontFamily: SCI_FONTS.uiBold, fontSize: 13.5, lineHeight: 21, textAlign: 'center' },
  wire: { width: 72, alignItems: 'center', gap: 4 },
  word: { fontFamily: SCI_FONTS.uiBold, fontSize: 12, textAlign: 'center' },
  wireLine: { height: 2, width: '100%' },
  why: { fontFamily: SCI_FONTS.ui, fontSize: 14, lineHeight: 25, textAlign: 'center' },
  start: { textAlign: 'left' },
  option: { borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionText: { flex: 1, fontFamily: SCI_FONTS.uiMedium, fontSize: 15.5, lineHeight: 26 },
  again: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  againText: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  practice: { flexDirection: 'row', gap: 12, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
})
