import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated'
import type { Chapter, MindNode, SciBook } from '@/sciences/types'
import { toArabicNum } from '@/sciences'
import { glass, SCI_FONTS, type SciLook } from '@/sciences/interactive'
import { rtl } from '@/components/sciences/SciParts'
import { Reveal, Section, useInView } from '@/components/sciences/Scroll'

/*
 * The chapter's close, read by scrolling like the rest of it: its mind map
 * growing branch by branch, its takeaways and questions to look back on,
 * and the thread that ties it to the other chapters. All the book's text.
 */

/* ───────────── the mind map ───────────── */

/** The chapter's map: the root, then each branch drawn down the trunk with its leaves coming in one by one. */
export function MindMap({ map, c }: { map: MindNode; c: SciLook }) {
  const branches = map.children ?? []
  if (!branches.length) return null
  return (
    <Section style={s.section}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>خريطة الباب</Text></Reveal>
      <Reveal style={s.rootRow}>
        <View style={[s.root, { backgroundColor: c.primary }]}>
          <Text style={[s.rootText, { color: c.onPrimary }]}>{map.label}</Text>
        </View>
      </Reveal>
      {branches.map((b, i) => <Branch key={i} node={b} c={c} last={i === branches.length - 1} />)}
    </Section>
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
    <Section style={s.section}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>راجع قبل ما تكمل</Text></Reveal>
      {takeaways.map((t, i) => (
        <Reveal key={i} from="start" style={s.takeaway}>
          <Text style={[s.num, { color: c.gold }]}>{toArabicNum(i + 1)}</Text>
          <Text style={[rtl, s.flex, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: fs - 4, lineHeight: Math.round((fs - 4) * 1.8) }]}>{t}</Text>
        </Reveal>
      ))}
      {faq.length ? <Reveal><Text style={[rtl, s.hint, { color: c.muted }]}>أسئلة الباب: اقرأ السؤال وفكّر، ثم اقلب الكارت.</Text></Reveal> : null}
      {faq.map((q, i) => <Reveal key={i}><Card q={q.question} a={q.answer} c={c} /></Reveal>)}
    </Section>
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
        <Text style={[rtl, s.kind, { color: open ? c.primary : c.gold }]}>{open ? 'الجواب' : 'سؤال'}</Text>
        <Text style={[rtl, open ? s.answer : s.question, { color: c.text }]}>{open ? a : q}</Text>
        <Text style={[s.turn, { color: c.muted }]}>{open ? 'اقلب للسؤال' : 'اقلب للجواب'}</Text>
      </Animated.View>
    </Pressable>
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
    <Section style={s.section}>
      <Reveal><Text style={[rtl, s.label, { color: c.primary }]}>الخيط بين الأبواب</Text></Reveal>
      {links.map((r) => {
        const from = byId(r.from)
        const to = byId(r.to)
        if (!from || !to) return null
        return <Link key={r.id} from={from} to={to} here={chapter.id} word={r.label} why={r.explanation} c={c} onOpen={onOpen} />
      })}
    </Section>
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
        <Text style={[s.nodeNum, { color: isHere ? c.onPrimary : c.gold }]}>الباب {toArabicNum(ch.order)}</Text>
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
  section: { paddingHorizontal: 22, paddingVertical: 28, gap: 14 },
  label: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  kind: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  hint: { fontFamily: SCI_FONTS.ui, fontSize: 13.5, lineHeight: 24 },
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
})
