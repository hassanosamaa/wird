import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Image, PixelRatio, Pressable, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { easing } from '@/animations/motion'
import { Icon, type IconName } from '@/components/Icons'
import { PaperFrame } from '@/components/PaperFrame'
import { PressableScale } from '@/components/PressableScale'
import { ReadingPrefsSheet, ReadingSoundSheet } from '@/components/ReadingPrefs'
import { ReadingSound } from '@/components/ReadingSound'
import { BookLabel, BookPoint, pageOf } from '@/components/BookScreen'
import { usePlayer } from '@/contexts/PlayerContext'
import { isNode, layOut, pieceKey, type Block, type Heights, type Piece, type TextBlock } from '@/reading/pages'
import { shareView } from '@/services/shareImage'
import { useReadingStyle } from '@/store/readingPrefs'
import { turnOnReadingSound } from '@/services/readingSound'
import { usePlacesReady, useReadingPlaces } from '@/store/readingPlace'
import { useReadingSound } from '@/store/readingSound'
import { ThemeOverride } from '@/theme/ThemeProvider'
import { BOOK_PT, VINTAGE, VINTAGE_FONTS, vintageTheme } from '@/theme/vintage'

/** The page's measures on the paper picture's 386-wide print; all grow with the sheet. */
const SHEET = 386
/** Head and foot: the running title and its rule, the page number and the two buttons. */
const BAND = 62
const MARGIN = 34
/** Between the rule at the head and the first line. */
const LEAD = 18
/** Head and foot keep between the frame's corner ornaments. */
const CORNER = 62

/** Between paragraphs, in lines of text. */
const GAP = 0.8
const LOGO = require('../../assets/logo-mark.png')

const TURN_MS = 320
/** How much of the page a finger must drag to turn it, or how fast it must flick. */
const TURN_AT = 0.22
const FLICK = 450
/** How long «من الأول» stays over the page a chapter was reopened at. */
const BACK_MS = 7000

/** Where the reader is: a block, and how far into its text. It outlives a change of type size. */
interface Place { block: number; from: number }

interface Mark { book: string; item: string }

/**
 * A book, read by turning its pages: each fills the screen, its paragraphs
 * well apart, the book's name, the app's small logo and a rule at its head and
 * its number at the foot.
 * Pages turn as an Arabic book's do — the finger drags toward the right for
 * the next one — and nothing scrolls. Each page can be sent as a picture.
 *
 * `blocks` is null while the text is still being fetched. Given `mark`, it
 * opens on the page it was left at, and keeps the place as pages turn.
 */
export function BookReader({ book, blocks, turnTo, mark }: {
  /** The running title. */
  book: string
  blocks: Block[] | null
  /** A block to turn to when it changes. */
  turnTo?: number | null
  /** The book and the chapter its place is kept under. */
  mark?: Mark
}) {
  const ready = usePlacesReady() || !mark
  return (
    <ThemeOverride theme={vintageTheme}>
      <StatusBar style="dark" />
      <ReadingSound />
      {/* Mounted anew once the places are read: it takes its own only as it opens. */}
      <Reader key={ready ? 'open' : 'wait'} book={book} blocks={ready ? blocks : null} turnTo={turnTo} mark={mark} />
    </ThemeOverride>
  )
}

function Reader({ book, blocks, turnTo, mark }: { book: string; blocks: Block[] | null; turnTo?: number | null; mark?: Mark }) {
  const insets = useSafeAreaInsets()
  const r = useReadingStyle()
  const reduced = useReducedMotion()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const { width, height } = size
  const k = Math.max(1, width / SHEET)
  const room = {
    width: width - MARGIN * k * 2,
    height: height - insets.top - insets.bottom - (BAND * 2 + LEAD) * k,
  }

  /* ── the pages ── */

  const scale = PixelRatio.getFontScale()
  const setting = `${room.width}:${r.fontSize}:${scale}`
  const store = useRef<{ setting: string; heights: Heights }>({ setting, heights: new Map() })
  if (store.current.setting !== setting) store.current = { setting, heights: new Map() }
  const heights = store.current.heights
  const [measured, setMeasured] = useState(0)

  const { pages, pending, done } = useMemo(
    () =>
      blocks && width
        ? layOut(blocks, { ...room, fontSize: r.fontSize * scale, lineHeight: r.lineHeight * scale, gap: r.lineHeight * GAP }, heights)
        : { pages: [], pending: [], done: false },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocks, setting, room.height, measured],
  )

  const onMeasured = (key: string, h: number) => {
    if (heights.has(key)) return
    heights.set(key, h)
    if (pending.every((p) => heights.has(pieceKey(blocks![p.block] as TextBlock, p)))) setMeasured((n) => n + 1)
  }

  /* ── where the reader is ── */

  const [opened] = useState<Place>(() => {
    const kept = mark && useReadingPlaces.getState().places[mark.book]?.[mark.item]
    return kept ? { block: kept.block, from: kept.from } : { block: 0, from: 0 }
  })
  const [place, setPlace] = useState<Place>(opened)
  const index = useMemo(() => {
    const last = pages[pages.length - 1]
    // Not laid out as far as the reader's place yet.
    if (!last || (!done && last[last.length - 1].block < place.block)) return -1
    let at = 0
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i][0]
      if (p.block < place.block || (p.block === place.block && p.from <= place.from)) at = i
    }
    return at
  }, [pages, done, place])

  /** The page on top, a fraction while one is turning. */
  const pos = useSharedValue(0)
  const at = useSharedValue(0)
  const count = useSharedValue(0)
  const turning = useRef<number | null>(null)

  useLayoutEffect(() => { count.value = pages.length }, [pages.length, count])
  useLayoutEffect(() => {
    if (index < 0) return
    at.value = index
    // A page turned by hand is already on its way there; any other move lands at once.
    if (turning.current !== index) pos.value = index
    turning.current = null
  }, [index, at, pos])

  const arrive = useCallback((to: number) => {
    const p = pages[to]?.[0]
    if (!p) return
    turning.current = to
    setPlace({ block: p.block, from: p.from })
  }, [pages])

  const turn = (to: number) => {
    if (to < 0 || to >= pages.length || to === index) return
    pos.value = reduced ? to : withTiming(to, { duration: TURN_MS, easing: easing.out })
    arrive(to)
  }

  // Only when it changes: on opening, the kept place comes first.
  const turnedTo = useRef(turnTo)
  useEffect(() => {
    if (turnTo === turnedTo.current) return
    turnedTo.current = turnTo
    if (turnTo != null) setPlace({ block: turnTo, from: 0 })
  }, [turnTo])

  // A page with no text yet — today's, before it is uncovered — is no place to keep.
  const hasText = !!blocks?.some((b) => !isNode(b))
  const markBook = mark?.book
  const markItem = mark?.item
  useEffect(() => {
    if (!markBook || markItem == null || !hasText || index < 0) return
    useReadingPlaces.getState().save(markBook, markItem, {
      ...place, page: index + 1, ...(done ? { pages: pages.length } : null),
    })
  }, [markBook, markItem, hasText, place, index, done, pages.length])

  // Reopened midway: a way back to the first page, until a page is turned.
  const [back, setBack] = useState(opened.block > 0 || opened.from > 0)
  const offered = back && place === opened && index > 0
  useEffect(() => {
    if (!offered) return
    const t = setTimeout(() => setBack(false), BACK_MS)
    return () => clearTimeout(t)
  }, [offered])

  // Letting go of a page over a verse's place is not a tap on it.
  const turnedAt = useRef(0)
  const noteTurn = useCallback(() => { turnedAt.current = Date.now() }, [])
  const wasTurn = useCallback(() => Date.now() - turnedAt.current < 300, [])

  const start = useSharedValue(0)
  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-24, 24])
    .onStart(() => { start.value = pos.value })
    .onUpdate((e) => {
      const to = start.value + e.translationX / width
      // No further than the page on either side, and only a tug past the covers.
      const low = Math.max(at.value - 1, -0.06)
      const high = Math.min(at.value + 1, count.value - 1 + 0.06)
      pos.value = Math.min(high, Math.max(low, to))
    })
    .onEnd((e) => {
      runOnJS(noteTurn)()
      const moved = pos.value - at.value
      const step =
        (moved > TURN_AT && e.velocityX > -FLICK) || (moved > 0 && e.velocityX > FLICK) ? 1
        : (moved < -TURN_AT && e.velocityX < FLICK) || (moved < 0 && e.velocityX < -FLICK) ? -1
        : 0
      const to = Math.min(count.value - 1, Math.max(0, at.value + step))
      pos.value = withTiming(to, { duration: reduced ? 0 : TURN_MS, easing: easing.out })
      if (to !== at.value) {
        at.value = to
        runOnJS(arrive)(to)
      }
    })

  /* ── the page as a picture, and the type size ── */

  const sheet = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)
  const [sizing, setSizing] = useState(false)
  const [sounding, setSounding] = useState(false)
  const soundOn = useReadingSound((x) => x.enabled)
  const fetching = useReadingSound((x) => x.progress != null)
  // Off, a press turns it on, and only then does its volume come up: an iPhone
  // cannot show the question about the download over an open sheet.
  const openSound = async () => {
    if (soundOn || (await turnOnReadingSound())) setSounding(true)
  }
  const page = index < 0 ? null : pages[index]
  const readable = !!page && page.some((p) => p.text)

  const share = async () => {
    if (!sheet.current || !page || busy) return
    setBusy(true)
    // A frame for the icons to step off the page.
    await new Promise<void>((next) => requestAnimationFrame(() => requestAnimationFrame(() => next())))
    await shareView(sheet.current, `${page.map((p) => p.text).filter(Boolean).join('\n\n')}\n\n— ${book}`, 'مشاركة الصفحة')
    setBusy(false)
  }

  // Lower pages lie on top; the ones a quick second turn may still show stay mounted.
  const shown = index < 0 ? [] : [index + 1, index, index - 1, index - 2].filter((i) => i >= 0 && i < pages.length)
  const paper = (
    <PaperFrame
      width={width}
      height={height - insets.top - insets.bottom}
      bleedTop={insets.top}
      bleedBottom={insets.bottom}
    />
  )
  const band = { height: BAND * k, paddingHorizontal: CORNER * k }

  return (
    <View
      style={s.fill}
      onLayout={(e) => {
        const l = e.nativeEvent.layout
        setSize((was) => (was.width === l.width && was.height === l.height ? was : { width: l.width, height: l.height }))
      }}
    >
      {index < 0 && width ? paper : null}
      <GestureDetector gesture={pan}>
        <View style={s.stack}>
          {shown.map((i) => {
            const p = pages[i]
            const b = blocks![p[0].block]
            return (
              <Leaf key={i} i={i} pos={pos} width={width} current={i === index}>
                <View ref={i === index ? sheet : undefined} collapsable={false} style={s.sheet}>
                  {paper}
                  <View style={[s.inner, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
                    <View style={[s.head, band]}>
                      <View style={s.headRow}>
                        <View style={s.logoSpace} />
                        <Text style={s.book} numberOfLines={1} maxFontSizeMultiplier={1.2}>{book}</Text>
                        <Image source={LOGO} fadeDuration={0} style={s.logo} />
                      </View>
                      <View style={s.rule} />
                    </View>
                    <View style={[s.body, { paddingTop: LEAD * k, paddingHorizontal: MARGIN * k, gap: r.lineHeight * GAP }]}>
                      {isNode(b) ? <Controls>{b.node}</Controls> : p.map((x) => {
                        const part = blocks![x.block]
                        return isNode(part) ? (
                          // At the foot of the last page, and not in its picture.
                          <View key="end" style={[s.end, busy && s.gone]}>{part.node}</View>
                        ) : (
                          <PieceText key={`${x.block}:${x.from}`} block={part} piece={x} wasTurn={wasTurn} />
                        )
                      })}
                    </View>
                    <View
                      style={[s.foot, band]}
                      accessible
                      accessibilityRole="adjustable"
                      accessibilityLabel={`صفحة ${done ? pageOf(i + 1, pages.length) : pageOf(i + 1)}`}
                      accessibilityActions={[{ name: 'increment', label: 'الصفحة التالية' }, { name: 'decrement', label: 'الصفحة السابقة' }]}
                      onAccessibilityAction={(e) => turn(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
                    >
                      <Text style={s.number} maxFontSizeMultiplier={1.2}>
                        {done ? pageOf(i + 1, pages.length) : pageOf(i + 1)}
                      </Text>
                    </View>
                  </View>
                </View>
              </Leaf>
            )
          })}
        </View>
      </GestureDetector>

      {/* Over the page, not on it: the picture sent has no buttons. */}
      {page ? (
        <View style={[s.tools, band, { bottom: insets.bottom }]} pointerEvents="box-none">
          <View style={s.toolPair}>
            <Tool icon="textSize" label="حجم الخط" onPress={() => setSizing(true)} />
            <Tool icon={soundOn ? 'volumeHigh' : 'volumeOff'} label={fetching ? 'صوت القراءة بيتحمّل' : 'صوت مع القراءة'} onPress={() => void openSound()} busy={fetching} />
          </View>
          {readable ? <Tool icon="share" label="مشاركة الصفحة صورة" onPress={() => void share()} faded={busy} /> : null}
        </View>
      ) : null}
      {offered ? (
        // Over the running title, where it hides none of the text.
        <View style={[s.backRow, { top: insets.top, height: BAND * k }]} pointerEvents="box-none">
          <PressableScale
            onPress={() => { setBack(false); setPlace({ block: 0, from: 0 }) }}
            haptic="Light"
            scaleTo={0.95}
            accessibilityLabel="وقفت هنا المرة اللي فاتت — اضغط ترجع لأول صفحة"
          >
            <View style={s.back}>
              <Text style={s.backText} maxFontSizeMultiplier={1.2}>وقفت هنا · ابدأ من الأول</Text>
            </View>
          </PressableScale>
        </View>
      ) : null}
      {sizing ? <ReadingPrefsSheet onClose={() => setSizing(false)} /> : null}
      {sounding ? <ReadingSoundSheet onClose={() => setSounding(false)} /> : null}

      {/* What comes next, set out of sight to be measured. */}
      {pending.length ? (
        <View style={[s.measure, { width: room.width }]} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          {pending.map((p) => {
            const b = blocks![p.block] as TextBlock
            const key = pieceKey(b, p)
            return (
              <View key={`${setting}:${p.block}:${p.from}:${p.text.length}`} onLayout={(e) => onMeasured(key, e.nativeEvent.layout.height)}>
                <PieceText block={b} piece={p} />
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

/** One leaf of the book: drawn aside to the right as it turns, its shadow on the one under it. */
function Leaf({ i, pos, width, current, children }: {
  i: number
  pos: SharedValue<number>
  width: number
  current: boolean
  children: React.ReactNode
}) {
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.min(1.1, Math.max(0, pos.value - i)) * width }],
  }))
  const edge = useAnimatedStyle(() => ({ opacity: pos.value > i && pos.value < i + 1 ? 1 : 0 }))
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, i - pos.value)) * 0.22 }))
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, moved]}
      pointerEvents={current ? 'auto' : 'none'}
      aria-hidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
    >
      {children}
      <Animated.View style={[StyleSheet.absoluteFill, s.shade, shade]} pointerEvents="none" />
      <Animated.View style={[s.edge, edge]} pointerEvents="none">
        <LinearGradient colors={['rgba(29,22,11,0)', 'rgba(29,22,11,0.28)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.fill} />
      </Animated.View>
    </Animated.View>
  )
}

/** The buttons that close a chapter. Only this may scroll, when large type outgrows the page. */
function Controls({ children }: { children: React.ReactNode }) {
  const playing = usePlayer().current != null
  return (
    <ScrollView
      style={s.fill}
      contentContainerStyle={[s.controls, playing && s.overPlayer]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  )
}

function Tool({ icon, label, onPress, faded, busy }: { icon: IconName; label: string; onPress: () => void; faded?: boolean; busy?: boolean }) {
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={[s.tool, faded && s.faded]}>
        {busy ? <ActivityIndicator size="small" color={VINTAGE.control} /> : <Icon name={icon} size={18} color={VINTAGE.control} />}
      </View>
    </PressableScale>
  )
}

const LISTED = /^[–•-]\s+/

/** A paragraph: ayah, hadith and explanation all in the same face, size and ink. */
const PieceText = React.memo(function PieceText({ block, piece, wasTurn }: {
  block: TextBlock
  piece: Piece
  /** Whether a press just now was the end of a page turn. */
  wasTurn?: () => boolean
}) {
  const r = useReadingStyle()
  const text = { color: r.color, fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: r.lineHeight }
  const title = r.pt(BOOK_PT.pageTitle)
  const ref = r.pt(BOOK_PT.ref)

  return (
    <View style={s.text}>
      {piece.first && block.title ? (
        <Text style={[s.title, { fontSize: title, lineHeight: Math.round(title * 1.7) }]}>{block.title}</Text>
      ) : null}
      {piece.first && block.heading ? (
        <Text style={[s.heading, { fontFamily: r.boldFamily, fontSize: r.fontSize, lineHeight: r.lineHeight }]}>{block.heading}</Text>
      ) : null}
      {piece.first && block.label ? <BookLabel>{block.label}</BookLabel> : null}
      {piece.text.split('\n').map((line, i) => {
        const words = (
          <Text
            selectable
            style={[s.words, text]}
          >
            {line.replace(LISTED, '')}
          </Text>
        )
        return LISTED.test(line) ? <BookPoint key={i}>{words}</BookPoint> : <View key={i}>{words}</View>
      })}
      {piece.last && block.source ? (
        <Pressable onPress={() => { if (!wasTurn?.()) block.onSource?.() }} disabled={!block.onSource} hitSlop={10} accessibilityRole={block.onSource ? 'link' : undefined} style={s.source}>
          {block.onSource ? <Icon name="mushaf" size={13} color={VINTAGE.muted} /> : null}
          <Text style={[s.sourceText, { fontSize: ref, lineHeight: Math.round(ref * 1.6) }]}>{block.source}</Text>
        </Pressable>
      ) : null}
    </View>
  )
  // The pages are laid out anew as more is measured; the same words are not drawn again.
}, (was, now) => was.block === now.block && was.piece.text === now.piece.text
  && was.piece.first === now.piece.first && was.piece.last === now.piece.last)

const EDGE = 22

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { flex: 1, overflow: 'hidden', backgroundColor: VINTAGE.paper },
  sheet: { flex: 1, backgroundColor: VINTAGE.paper },
  inner: { flex: 1 },
  shade: { backgroundColor: VINTAGE.ink },
  // Under forced RTL the end is the left: the side the next page appears from.
  edge: { position: 'absolute', top: 0, bottom: 0, end: -EDGE, width: EDGE },
  head: { justifyContent: 'flex-end', paddingBottom: 10, gap: 4 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 24, height: 24, borderRadius: 12 },
  // As wide as the logo, so the title stays at the page's middle.
  logoSpace: { width: 24 },
  book: { flex: 1, textAlign: 'center', writingDirection: 'rtl', color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 15, lineHeight: 24 },
  rule: { height: 1, backgroundColor: VINTAGE.accent },
  body: { flex: 1 },
  foot: { alignItems: 'center', justifyContent: 'center' },
  number: { color: VINTAGE.muted, fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 14, lineHeight: 22 },
  tools: { position: 'absolute', start: 0, end: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolPair: { flexDirection: 'row' },
  backRow: { position: 'absolute', start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  back: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, borderColor: VINTAGE.control, backgroundColor: VINTAGE.paper },
  backText: { color: VINTAGE.control, fontFamily: VINTAGE_FONTS.ui, fontSize: 14, lineHeight: 22, textAlign: 'center' },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  faded: { opacity: 0.4 },
  controls: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingVertical: 8 },
  end: { marginTop: 'auto', gap: 14 },
  gone: { opacity: 0 },
  overPlayer: { paddingBottom: 130 },
  measure: { position: 'absolute', top: 0, start: 0, opacity: 0 },
  text: { gap: 6 },
  title: { textAlign: 'center', writingDirection: 'rtl', color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.title, marginBottom: 10 },
  heading: { textAlign: 'start', writingDirection: 'rtl', color: VINTAGE.heading, marginBottom: 4 },
  words: { textAlign: 'start', writingDirection: 'rtl' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  sourceText: { flexShrink: 1, textAlign: 'start', writingDirection: 'rtl', color: VINTAGE.muted, fontFamily: VINTAGE_FONTS.ui },
})
