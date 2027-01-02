import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, View,
  type GestureResponderEvent, type ScrollViewInstance,
} from 'react-native'
import { SURAH_NAMES } from '@/api'
import { MadaniFrame, OpeningFrame, openingBox, SurahBanner } from '@/components/MadaniOrnaments'
import { PressableScale } from '@/components/PressableScale'
import {
  ayahKey, basmalahGlyphs, flowPage, juzOfPage, madaniPage, samePos, surahsOn,
  type MadaniLine, type MadaniPrint,
} from '@/madani'
import { loadMadaniPage, madaniFamily, madaniReady, NotAllowed } from '@/services/madaniFonts'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AyahPos } from '@/wird'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** From the screen's edge to the frame, and from the frame to the words. */
const EDGE = 2
const CLEAR = 5
/** Spare room either side of a line, so rounding can never cost it a word. */
const SLACK = 12
/** The strip over the frame (surah, juz) and the one under it (the number). */
const STRIP = 24
/** A line's height in ems: what the letters need, and as loose as it may get. */
const TIGHT = 1.6
const LOOSE = 2.2
/** And in letters larger than the print's, where the page scrolls. */
const FLOW = 2
/** The width of a full page's lines in each print, in ems. */
const FULL: Record<MadaniPrint, number> = { plain: 14.1, tajweed: 16.05 }
/** The space put between words there: one from a font whose width is known. */
const SPACE = '\u00A0'
const SPACE_FONT = 'UthmanicHafs'
const SPACE_EM = 0.2197

interface Props {
  page: number
  print: MadaniPrint
  /** Whether it is the one being read, not a neighbour waiting its turn. */
  current: boolean
  width: number
  height: number
  /** Room kept clear at the bottom, for the listening card. */
  bottomPad: number
  active: AyahPos | null
  selected: AyahPos | null
  /** The marked ayah of each surah, by surah number. */
  marks: Record<number, number>
  onPress: (pos: AyahPos, e: GestureResponderEvent) => void
  /** Memorizing: the verses uncovered so far, the rest being hidden. Null when not. */
  revealed: Set<string> | null
  onReveal: (pos: AyahPos) => void
  /** How much larger than the print's its letters are; past 1 the lines are set again. */
  scale: number
}

/** One page of the Madani mushaf: its fifteen lines, as they are printed. */
export const MadaniPage = React.memo(function MadaniPage({
  page, print, current, width, height, bottomPad, active, selected, marks, onPress,
  revealed, onReveal, scale,
}: Props) {
  const { colors, radius, typography } = useTokens()
  const data = useMemo(() => madaniPage(page, print), [page, print])
  const { lines } = data
  // The basmalah is written in the first page's letters.
  const needsFirst = useMemo(() => lines.some((l) => l.kind === 'basmalah'), [lines])
  const isReady = useCallback(
    () => madaniReady(page, print) && (!needsFirst || madaniReady(1, print)), [page, print, needsFirst])

  const [state, setState] = useState<'ready' | 'loading' | 'refused' | 'failed'>(
    () => (isReady() ? 'ready' : 'loading'))
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const load = useCallback((ask = false) => {
    if (isReady()) { setState('ready'); return }
    setState('loading')
    loadMadaniPage(page, print, ask)
      .then(() => (needsFirst ? loadMadaniPage(1, print, ask) : undefined))
      .then(() => { if (alive.current) setState('ready') })
      .catch((err) => { if (alive.current) setState(err instanceof NotAllowed ? 'refused' : 'failed') })
  }, [page, print, needsFirst, isReady])
  // Again when the page is turned to: the answer, or the connection, may have changed.
  useEffect(() => { load() }, [load, current])

  const thick = Math.min(20, Math.max(11, Math.min(width, height) * 0.034))
  const top = STRIP + thick + CLEAR
  // The first two pages have a frame of their own, which carries the title too.
  const first = lines[0]
  const flowing = scale > 1
  const opening = !flowing && page <= 2 && first.kind === 'title' ? first.surah : 0
  const box = openingBox(width - EDGE * 2, width > height ? Infinity : height - STRIP * 2)
  const room = opening ? box.room : width - (EDGE + thick + CLEAR) * 2
  const space = opening ? box.space : height - top * 2
  const count = opening ? lines.length - 1 : Math.max(lines.length, 15)
  const { size, slot, shown } = useMemo(() => {
    const own = opening ? lines.slice(1) : lines
    // The opening pages' lines are of every length, set in one size that the longest fits.
    const em = page <= 2 ? Math.max(...own.map((l) => (l.kind === 'words' ? l.em : 0))) : data.em
    const byWidth = room / em
    const each = space / count
    // Lying on its side the page keeps its width, and is scrolled.
    const side = width > height
    const fit = side ? byWidth : Math.min(byWidth, each / TIGHT)
    if (flowing) {
      // From the size a full page has, the openings' few words included.
      const size = (page <= 2 ? Math.min(fit, room / FULL[print]) : fit) * scale
      return { size, slot: size * FLOW, shown: flowPage(page, print, room / size) }
    }
    return {
      size: fit,
      slot: side ? byWidth * 1.9 : Math.min(each, fit * (opening ? LOOSE * 1.25 : LOOSE)),
      // Lines a hair off the page's width are brought to it, so both edges
      // are straight; the short ones that close a surah stay short.
      shown: own.map((l): MadaniLine => (
        !opening && l.kind === 'words' && l.em > em * 0.94 ? { ...l, fit: em / l.em } : l)),
    }
  }, [room, space, width, height, count, lines, data.em, opening, flowing, scale, page, print])

  const tall = opening ? box.height + STRIP * 2 : slot * shown.length + top * 2
  const full = Math.max(tall, height)
  /** Where the first line starts. */
  const from = (full - slot * shown.length) / 2

  // While something is recited under the card, its line is kept in sight.
  const scroll = useRef<ScrollViewInstance>(null)
  const heardLine = active
    ? shown.findIndex((l) => l.kind === 'words' && l.runs.some((r) => samePos(active, r.surah, r.ayah)))
    : -1
  useEffect(() => {
    // A page that has been turned away from begins from its top when turned back to.
    if (!current) { if (flowing) scroll.current?.scrollTo({ y: 0, animated: false }); return }
    if ((bottomPad > 0 || flowing) && heardLine >= 0) {
      // Once it is laid out: a page just opened has nowhere to scroll to yet.
      const timer = setTimeout(() => {
        scroll.current?.scrollTo({ y: Math.max(0, from + (heardLine - 2) * slot), animated: true })
      }, 80)
      return () => clearTimeout(timer)
    }
    if (bottomPad === 0 && !flowing) scroll.current?.scrollTo({ y: 0, animated: true })
  }, [current, heardLine, bottomPad, slot, from, flowing])

  const head = { color: colors.quranOrnament, fontSize: typography.caption }

  const body = state === 'ready' ? shown.map((line, i) => (
    <Line
      key={i}
      line={line}
      family={madaniFamily(page, print)}
      print={print}
      size={line.kind === 'words' ? size * (line.fit ?? 1) : size}
      slot={slot}
      room={room}
      active={active}
      selected={selected}
      marks={marks}
      onPress={onPress}
      revealed={revealed}
      onReveal={onReveal}
    />
  )) : state === 'loading' ? (
    <ActivityIndicator size="large" color={colors.primary} />
  ) : (
    <View style={s.wait}>
      <Text style={[s.waitTxt, { color: colors.textSecondary, fontSize: typography.body }]}>
        {state === 'refused'
          ? 'الصفحة دي محتاجة تنزل مرة واحدة، وبعدها تفتح من غير نت.'
          : 'الصفحة ما نزلتش. اتأكد من النت وجرّب تاني.'}
      </Text>
      <PressableScale onPress={() => load(true)} haptic="Light" scaleTo={0.96}>
        <View style={[s.waitBtn, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
          <Text style={[s.waitBtnTxt, { color: colors.textOnPrimary }]}>
            {state === 'refused' ? 'حمّل الصفحة' : 'جرّب تاني'}
          </Text>
        </View>
      </PressableScale>
    </View>
  )

  return (
    <ScrollView
      ref={scroll}
      scrollEnabled={tall + bottomPad > height + 1}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: bottomPad }}
    >
      <View style={{ height: full, backgroundColor: colors.quranPaper }}>
        <View style={s.strip}>
          <Text style={head}>{surahsOn(page, print).map((n) => SURAH_NAMES[n]).join(' · ')}</Text>
          <Text style={head}>الجزء {toArabicNum(juzOfPage(page, print))}</Text>
        </View>

        {opening ? (
          <View style={s.body}>
            <OpeningFrame surah={opening} width={box.width} height={box.height}>{body}</OpeningFrame>
          </View>
        ) : (
          <View style={s.body}>
            <View style={s.frame} pointerEvents="none">
              <MadaniFrame width={width - EDGE * 2} height={full - STRIP * 2} thick={thick} />
            </View>
            {body}
          </View>
        )}

        <View style={[s.strip, s.foot]}>
          <Text style={head}>{toArabicNum(page)}</Text>
        </View>
      </View>
    </ScrollView>
  )
})

interface LineProps {
  line: MadaniLine
  family: string
  print: MadaniPrint
  size: number
  slot: number
  room: number
  active: AyahPos | null
  selected: AyahPos | null
  marks: Record<number, number>
  onPress: Props['onPress']
  revealed: Props['revealed']
  onReveal: Props['onReveal']
}

function Line({ line, family, print, size, slot, room, active, selected, marks, onPress, revealed, onReveal }: LineProps) {
  const { colors } = useTokens()

  if (line.kind === 'title') {
    return (
      <View style={[s.line, { height: slot, width: room }]}>
        <SurahBanner surah={line.surah} width={room} slot={slot} />
      </View>
    )
  }

  // The letters reach past a tight line above and below, and a Text cuts what
  // is outside it: so it is given room past the line, laid over its neighbours.
  const over = Math.max(0, (size * 2 - slot) / 2)
  const face = {
    fontSize: size,
    lineHeight: slot,
    color: colors.quranText,
    width: room + SLACK * 2,
    paddingVertical: over,
    marginVertical: -over,
  }

  if (line.kind === 'basmalah') {
    return (
      <View style={[s.line, { height: slot, width: room }]}>
        <Text allowFontScaling={false} style={[s.words, face, { fontFamily: madaniFamily(1, print) }]}>
          {basmalahGlyphs(print)}
        </Text>
      </View>
    )
  }

  // Small spaces and several of them, so the line's height stays its letters' own.
  const gap = line.gap ? line.gap / SPACE_EM : 0
  const spaces = Math.ceil(gap / 0.6)
  const space = gap > 0 ? (
    <Text style={{ fontFamily: SPACE_FONT, fontSize: (size * gap) / spaces }}>{SPACE.repeat(spaces)}</Text>
  ) : null

  // Never numberOfLines here: a line a hair too wide would lose its last word
  // to an ellipsis. It has SLACK to spare instead, and nothing may trim it.
  return (
    <View style={[s.line, { height: slot, width: room }]} pointerEvents="box-none">
      <Text
        allowFontScaling={false}
        style={[s.words, face, { fontFamily: family }]}
      >
        {line.runs.map((r) => {
          const on = samePos(selected, r.surah, r.ayah)
          const heard = samePos(active, r.surah, r.ayah)
          const marked = marks[r.surah] === r.ayah
          const hidden = revealed != null && !revealed.has(ayahKey(r.surah, r.ayah))
          const menu = (e: GestureResponderEvent) => onPress([r.surah, r.ayah], e)
          const press = hidden ? () => onReveal([r.surah, r.ayah]) : menu
          return (
            <Text
              key={`${r.surah}:${r.ayah}`}
              suppressHighlighting
              onPress={press}
              onLongPress={menu}
              // The face is named on every node: applyUIFont sets the UI one on each.
              style={{
                fontFamily: family,
                // Ink the shade of the block behind it, so uncovering a verse
                // moves nothing. Not 'transparent': Android reads that on an
                // inner span as no colour, and the verse would show.
                ...(hidden ? { color: colors.surface2 } : null),
                backgroundColor: hidden ? colors.surface2 : on ? alpha(colors.primary, 0.2) : heard ? colors.ayahHighlight : undefined,
              }}
            >
              {r.follows ? space : null}
              {space && r.words
                ? r.words.map((w, i) => <React.Fragment key={i}>{i ? space : null}{w}</React.Fragment>)
                : r.glyphs}
              {r.end ? (
                <Text
                  style={{
                    fontFamily: family,
                    color: marked ? colors.primary : colors.quranOrnament,
                    backgroundColor: marked ? alpha(colors.primary, 0.22) : undefined,
                  }}
                >
                  {r.end}
                </Text>
              ) : null}
            </Text>
          )
        })}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  strip: {
    height: STRIP, paddingHorizontal: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  foot: { justifyContent: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  line: { alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 0, textAlign: 'center', writingDirection: 'rtl' },
  frame: { position: 'absolute', top: 0, start: EDGE },
  wait: { alignItems: 'center', gap: 16, paddingHorizontal: 40 },
  waitTxt: { textAlign: 'center', lineHeight: 24 },
  waitBtn: { paddingHorizontal: 24, paddingVertical: 12 },
  waitBtnTxt: { fontSize: 14, fontWeight: '700' },
})
