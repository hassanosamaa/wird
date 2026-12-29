import React, {
  useCallback, useDeferredValue, useEffect, useMemo, useRef, useState,
} from 'react'
import {
  ActivityIndicator, FlatList, Platform,
  Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View,
  type GestureResponderEvent, type LayoutChangeEvent, type TextStyle,
  type TextLayoutEvent,
  type ScrollViewInstance, type FlatListInstance,
} from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tajweedColor, tajweedFor, type TajweedSeg } from '@/tajweed'
import { kashidaPoints, planKashida, stretchText, TATWEEL, type KashidaLine } from '@/kashida'
import { TajweedLegend } from '@/components/TajweedLegend'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  getQuranSurah, getQuranSurahWithTranslation, getAyahTafsir,
  ayahBracket, BISMILLAH, NO_BISMILLAH,
  type QuranAyah,
} from '@/quranApi'
import { SURAH_NAMES } from '@/api'
import { useQuranStore, pagesToday, pagesReadToday } from '@/store/quran'
import { useDaily } from '@/store/daily'
import { useMemorize, markedToday, todaysRange } from '@/store/memorize'
import { hifzOfSurah } from '@/hifz'
import { scopeOf, scopeSpan } from '@/wird'
import {
  cutIntoPages, pageBoxes, ayahInView, type MushafPageGroup, type Box,
} from '@/mushaf'
import { useAyatTiming } from '@/hooks/useAyatTiming'
import { usePlayer } from '@/contexts/PlayerContext'
import { useAyahVoice } from '@/hooks/useAyahVoice'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { useGoBack } from '@/hooks/useGoBack'
import { useKeepAwakeWhile, useNightShift, useReaderBrightness } from '@/hooks/useReadingComfort'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Screen, ErrorState } from '@/components/ui'
import { PageFrame, SurahPlate } from '@/components/MushafOrnaments'
import { AyahShareCard, type ShareAyah } from '@/components/AyahShareCard'
import { openSave } from '@/components/SaveSheet'
import { AyahTooltip, type AyahAction, type TooltipAnchor } from '@/components/AyahTooltip'
import { AyahFooter, type FooterContent } from '@/components/AyahFooter'
import { getSimpleExplanation, getSimpleSurah } from '@/services/simpleTafsir'
import { getEasyAyah, getEasySurah } from '@/services/easyTafsir'
import type { TafsirStyle } from '@/store/quran'
import { ListenPicker } from '@/components/ListenPicker'
import { ReaderMenu } from '@/components/ReaderMenu'
import { AyahListenCard } from '@/components/AyahListenCard'
import { SurahListenSheet } from '@/components/SurahListenSheet'
import { useFocus } from '@/store/focus'
import { useTokens, ThemeScope } from '@/theme/ThemeProvider'
import { alpha, type Theme } from '@/theme/tokens'
import { StatusBar } from 'expo-status-bar'
import { forDisplay } from '@/quranDisplay'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Verse numbers are set in ornate brackets rather than the U+06DD rosette.
 *
 * KFGQPC Hafs draws U+06DD as a wide hollow rosette meant to hold the number,
 * but it has no 'ccmp' and leaves the Arabic-Indic digits at full advance, so
 * they land beside the ornament instead of inside it — which reads as a dark
 * blob followed by a number. The brackets (U+FD3F/FD3E) are absent from that
 * font but present in the UI face, so the marker is set in the UI face.
 */

/** The API counts hizb quarters (1-240); a hizb is four of them. */
function hizbOf(hizbQuarter: number) {
  return Math.floor((hizbQuarter - 1) / 4) + 1
}

/** Which quarter of its hizb a quarter is: 1 opens the hizb, then 2, 3, 4. */
function rubOf(hizbQuarter: number) {
  return ((hizbQuarter - 1) % 4) + 1
}

/**
 * Amber, the colour a paper page takes under a warm lamp.
 *
 * Softer than the `#FF8B21` this started as. Laid over the page at the old
 * strength that one came out at `#F8CCA0` — an orange the rest of the app
 * never shows — so the warmth is now carried by a paler tint at a tenth
 * rather than a third, and the page still reads as the same paper.
 */
const NIGHT_TINT = '#FFC88A'

/**
 * Justified where the platform justifies correctly — iOS and the web — and
 * set flush to the start on Android.
 *
 * Android's inter-word justification gets the line wrong on this page: each
 * verse mixes two faces (the mushaf face for the words, the UI face for the
 * verse number), and at some font sizes on some screen widths it stretched a
 * line past its box, so the last word of the line was drawn outside and
 * vanished — «الرحمن الرحيم» read «الرحمن». A ragged edge is a matter of
 * looks; a word missing from the Quran is not, so Android does not justify.
 *
 * 'left' because the app forces RTL, which swaps it: this sets the page flush
 * to the right. (The old fallback said 'right', and so sat to the left.)
 */
const PAGE_ALIGN: TextStyle['textAlign'] =
  Platform.OS === 'ios' || Platform.OS === 'web' ? 'justify' : 'left'

// ─────────────────────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────────────────────

/** The bookmark flag that sits at the end of a flagged verse. */
interface MushafVerseProps {
  ayah: QuranAyah
  /** The coloured runs, or null to print the verse plain. */
  hidden: boolean
  /** Outside the section being memorized: faded into a soft blur. */
  dimmed: boolean
  selected: boolean
  active: boolean
  marked: boolean
  fontSize: number
  colors: Theme['colors']
  typography: Theme['typography']
  onPress: (ayah: QuranAyah, e?: GestureResponderEvent) => void
  onReveal: (ayahNum: number) => void
  /** The verse's tajweed runs, when the page is coloured. */
  segs?: TajweedSeg[]
  isDark: boolean
  /** The page's kashida (see src/kashida.ts), and where this verse's words start in it. */
  stretch: ReadonlyMap<number, number> | null
  base: number
  /**
   * The part of the verse this line holds, in the verse's own text laid end
   * to end (words, then « ﴿n﴾ », then the mark) — or all of it.
   */
  from?: number
  to?: number
}

/** `[a, b)` of `text` laid from `at`, cut to the window `[from, to)`. */
function cut(text: string, at: number, from: number, to: number): [number, number] | null {
  const a = Math.max(from, at)
  const b = Math.min(to, at + text.length)
  return a < b ? [a - at, b - at] : null
}

/**
 * One verse of the flowing mushaf page.
 *
 * Lifted out of the page builder and memoised, because the page is built as
 * one array and the slightest thing used to rebuild all of it: tapping a
 * verse, flagging a verse, or the recitation crossing into the next one.
 *
 * The verse is now a single text node plus its marker. It used to be a run of
 * coloured spans per tajweed rule — some five and a half thousand nodes in
 * Al-Baqarah — and in the longest surah, the one where it matters most, every
 * one of those actions had a visible pause behind it. The colouring is gone,
 * and with it the pause.
 *
 * Every prop is either a primitive or something held steady upstream, which is
 * what makes React's comparison tell the truth.
 */
const MushafVerse = React.memo(function MushafVerse({
  ayah, hidden, dimmed, selected, active, marked,
  fontSize, colors, typography, onPress, onReveal, segs, isDark, stretch, base,
  from = 0, to = Number.MAX_SAFE_INTEGER,
}: MushafVerseProps) {
  // The words: the tajweed runs or the plain text, each cut to this line and
  // drawn out where the page's kashida falls in it.
  const pieces = segs && !hidden && !dimmed
    ? segs.map((x) => ({ r: x.r, t: forDisplay(x.t) }))
    : [{ r: undefined as TajweedSeg['r'] | undefined, t: forDisplay(ayah.text) }]
  let at = 0
  const runs: { r?: TajweedSeg['r']; t: string }[] = []
  for (const x of pieces) {
    const c = cut(x.t, at, from, to)
    if (c) runs.push({ r: x.r, t: stretchText(x.t.slice(c[0], c[1]), base + at + c[0], stretch) })
    at += x.t.length
  }
  const tag = ' ' + ayahBracket(ayah.numberInSurah) + ' '
  const tagCut = cut(tag, at, from, to)
  // The mark: its one placeholder character, then a space.
  const markAt = at + tag.length
  const showMark = marked && from <= markAt && markAt < to
  return (
    <Text
      onPress={(e) => {
        // While memorising the first tap is for recall;
        // the menu returns once the text is visible.
        if (hidden) {
          onReveal(ayah.numberInSurah)
          return
        }
        onPress(ayah, e)
      }}
      onLongPress={(e) => onPress(ayah, e)}
      suppressHighlighting
      style={[
        // The page's Quran face would normally be inherited from the block
        // above, but applyUIFont sets the UI face on every Text node, and a
        // value set on the node itself beats anything inherited. So the
        // mushaf face has to be named here too.
        { fontFamily: typography.arabicQuran },
        hidden
          // Transparent ink over a block keeps the line breaks identical, so
          // revealing shifts nothing.
          // Not 'transparent': Android reads a zero colour on an inner span
          // as "none set" and inherits the page's ink, so the verse showed.
          // The ink is the block's own shade instead, opaque, so it vanishes.
          ? {
              color: colors.surface2,
              backgroundColor: colors.surface2,
            }
          : selected
            // Deliberately not the recitation colour: the two can be on
            // different ayat at once, and they should not be mistaken for
            // each other.
            ? {
                backgroundColor: alpha(colors.primary, 0.2),
                color: colors.quranText,
              }
            : active
              ? { backgroundColor: colors.ayahHighlight, color: colors.quranText }
              // Marking no longer touches the body of the verse at all: the
              // mark is the cartouche at its end, below.
              : undefined,
        // Outside the section being memorized: the ink nearly gone and a
        // wide soft shadow in its place, so the words read as a blur behind
        // the ayat in focus. A colour and a shadow, nothing inserted, so the
        // page keeps exactly the same line breaks.
        dimmed && !hidden && !selected
          ? {
              color: alpha(colors.quranText, 0.1),
              textShadowColor: alpha(colors.quranText, 0.4),
              textShadowRadius: Math.max(6, fontSize * 0.3),
              textShadowOffset: { width: 0, height: 0 },
            }
          : undefined,
      ]}
    >
      {/*
        Coloured by tajweed rule when that is on: the coloured edition's own
        letters, a run per rule. Not while hidden or blurred, where a run's
        own colour would show through the transparent ink.
      */}
      {runs.map((x, i) =>
        x.r ? (
          <Text key={i} style={{ color: tajweedColor(x.r, isDark), fontFamily: typography.arabicQuran }}>
            {x.t}
          </Text>
        ) : (
          <React.Fragment key={i}>{x.t}</React.Fragment>
        ))}
      {/*
        The verse number — and, where the reader has put one down, the mark.
       *
       * The mark sits at the end of the verse, on the number itself, the way
       * a slip of paper sits at the line you stopped on. It used to be a wash
       * of gold over the whole verse, which said "this verse" where the
       * reader meant "here".
       *
       * It is a ground colour and nothing more. Anything *inserted* into a
       * flowing block — an icon, a glyph that was not there a moment ago —
       * changes the block's metrics and makes the text engine lay the whole
       * paragraph out again; a colour changes none and only repaints.
       */}
      {tagCut ? (
        <Text
          style={{
            color: marked || selected ? colors.primary : colors.quranOrnament,
            opacity: hidden ? 0.45 : dimmed ? 0.18 : 1,
            fontSize: fontSize * 0.68,
            // The ornate brackets live in the UI face, not the mushaf one —
            // see the note on ayahBracket.
            fontFamily: typography.arabicUI,
          }}
        >
          {tag.slice(tagCut[0], tagCut[1])}
        </Text>
      ) : null}
      {/* The reader's own mark, the ribbon from the icon set. Inserting it
          re-lays the page once, when a verse is marked — not on every tap. */}
      {showMark ? (
        <Text>
          <Icon name="bookmarkFilled" size={Math.round(fontSize * 0.9)} color={colors.primary} />
          {markAt + 1 < to ? ' ' : ''}
        </Text>
      ) : null}
    </Text>
  )
})

interface MushafPageProps {
  group: MushafPageGroup
  /** Each of these is the verse number *if it falls on this page*, else null. */
  marked: number | null
  active: number | null
  selected: number | null
  /** The verses uncovered for memorisation, or null when not memorising. */
  revealed: Set<number> | null
  /** How many of *this page's* verses are uncovered. See the comparison. */
  revealedHere: number
  /** The section in focus (first and last verse); 0 when there is none. */
  focusFrom: number
  focusTo: number
  fontSize: number
  lineHeight: number
  colors: Theme['colors']
  typography: Theme['typography']
  onPress: (ayah: QuranAyah, e?: GestureResponderEvent) => void
  onReveal: (ayahNum: number) => void
  onMeasure: (page: number, y: number, height: number) => void
  /** The surah's tajweed runs by verse, or null when the page is plain. */
  tajweed: Record<number, TajweedSeg[]> | null
  isDark: boolean
}

/** One tatweel's width in the mushaf face, by font size (see src/kashida.ts). */
const TATWEEL_W = new Map<number, number>()
/** How full a line is drawn out, step by step back when it runs over. */
const FILL = [0.92, 0.6, 0]
/** Room past a line's end, so a line drawn alone never wraps. */
const LINE_SLACK = 8
/** The hizb quarter's rosette, between two verses. */
const ROSETTE = ' ۞ '

/**
 * One page of the mushaf: its verses, flowing into one another.
 *
 * Everything that can change about a page is handed to it as a number that is
 * null unless it concerns this page. A verse flagged on page fifty tells page
 * fifty-one nothing, so page fifty-one does not render and its text is never
 * measured again — which is the whole of the saving. See `cutIntoPages`.
 */

const MushafPage = React.memo(
  function MushafPage({
    group, marked, active, selected, revealed, revealedHere, focusFrom, focusTo,
    fontSize, lineHeight, colors, typography, onPress, onReveal, onMeasure, tajweed, isDark,
  }: MushafPageProps) {
    /*
     * Each verse as the page draws it, laid end to end — the same text the
     * line measurements come back in — where each verse and each hizb
     * rosette starts in it, and where a tatweel may go.
     */
    const layout = useMemo(() => {
      let flat = ''
      const bases: number[] = []
      const ends: number[] = []
      const quarters: number[] = []
      const points: number[] = []
      group.ayahs.forEach((ayah, i) => {
        const n = ayah.numberInSurah
        quarters.push(group.quarter[i] ? flat.length : -1)
        if (group.quarter[i]) flat += ROSETTE
        const hidden = revealed != null && !revealed.has(n)
        const dimmed = focusFrom > 0 && (n < focusFrom || n > focusTo)
        const segs = tajweed?.[n]
        const text = segs && !hidden && !dimmed
          ? segs.map((x) => forDisplay(x.t)).join('')
          : forDisplay(ayah.text)
        bases.push(flat.length)
        for (const k of kashidaPoints(text)) points.push(flat.length + k)
        flat += text + ' ' + ayahBracket(n) + ' '
        // The mark is an inline view: one placeholder character, whatever it is.
        if (marked === n) flat += '\uFFFF '
        ends.push(flat.length)
      })
      return { flat, bases, ends, quarters, points }
      // revealedHere stands for `revealed`, rebuilt on every reveal.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [group, tajweed, marked, revealedHere, revealed == null, focusFrom, focusTo])

    /*
     * Android: the page as one paragraph is measured, and then drawn a line
     * at a time, each line its own text holding exactly the words the
     * measure put on it.
     *
     * As one paragraph, a page measured a hair narrower than it was drawn
     * could break a line late, push a word down, and lose the last line under
     * the page's foot — the end of a verse went missing. A line drawn alone
     * cannot push its neighbour, and each has room to spare at its end, so
     * every word stays on the page.
     *
     * And each line short of its box is filled with kashida (src/kashida.ts),
     * its last word drawn out first. A line that still runs over, which only
     * that line would show, steps its kashida back.
     *
     * iOS justifies the paragraph itself and keeps it whole.
     */
    const byLine = Platform.OS === 'android'
    const [boxW, setBoxW] = useState(0)
    const sig = `${fontSize}|${lineHeight}|${boxW}|${layout.flat}|${marked}`
    const [measured, setMeasured] = useState<{ sig: string; lines: KashidaLine[] } | null>(null)
    const lines = measured?.sig === sig ? measured.lines : null
    /** How full each line is drawn out (FILL), stepped down where it ran over. */
    const [levels, setLevels] = useState<{ sig: string; at: number[] } | null>(null)
    const levelOf = (i: number) => (levels?.sig === sig ? levels.at[i] ?? 0 : 0)
    const [tw, setTw] = useState(() => TATWEEL_W.get(fontSize) ?? 0)

    const plan = useMemo(() => {
      if (!lines || !tw) return null
      const out = new Map<number, number>()
      // Every line but the page's last, which ends its verse where it ends.
      for (let i = 0; i < lines.length - 1; i++) {
        const fill = FILL[levelOf(i)] ?? 0
        if (!fill) continue
        const one = planKashida(layout.flat, [lines[i], { start: lines[i].end, end: lines[i].end, gap: 0 }], layout.points, tw, fill)
        one.forEach((v, k) => out.set(k, v))
      }
      return out.size ? out : null
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lines, tw, levels, layout])

    const onPageLayout = (e: TextLayoutEvent) => {
      if (!byLine || boxW <= 0 || lines) return
      const got = e.nativeEvent.lines
      // Is this the text we think it is? If not, the page stays whole.
      const drawn = got.map((l) => l.text).join('')
      const { flat } = layout
      let same = drawn.length === flat.length
      for (let i = 0; same && i < flat.length; i++) {
        if (flat[i] !== drawn[i] && flat[i] !== '\uFFFF') same = false
      }
      if (!same) return
      let at = 0
      setMeasured({
        sig,
        lines: got.map((l) => {
          const line = { start: at, end: at + l.text.length, gap: boxW - l.width }
          at = line.end
          return line
        }),
      })
    }

    /** One line ran over its box: its kashida steps back. */
    const overran = (i: number) => {
      if (levelOf(i) >= FILL.length - 1) return
      setLevels((cur) => {
        const at = cur?.sig === sig ? [...cur.at] : []
        at[i] = (at[i] ?? 0) + 1
        return { sig, at }
      })
    }

    /** The verses (and rosettes) in flat-text window [a, b), as spans. */
    const spans = (a: number, b: number, line: number) =>
      group.ayahs.map((ayah, i) => {
        const n = ayah.numberInSurah
        const q = layout.quarters[i]
        const qa = q >= 0 ? Math.max(a, q) : 0
        const qb = q >= 0 ? Math.min(b, q + ROSETTE.length) : 0
        const va = Math.max(a, layout.bases[i])
        const vb = Math.min(b, layout.ends[i])
        if (qa >= qb && va >= vb) return null
        return (
          <React.Fragment key={`${n}-${line}`}>
            {qa < qb ? (
              /*
               * The rosette is in the stored text already, but the page strips
               * it with the other round marks: the mushaf face leaves it at a
               * full letter width, where it lands as a dark blob beside the
               * words rather than an ornament between them. Set in the UI face
               * at a fraction of the body size it reads the way a printed
               * mushaf does.
               */
              <Text style={{ fontFamily: typography.arabicUI, fontSize: fontSize * 0.6, color: colors.quranOrnament }}>
                {ROSETTE.slice(qa - q, qb - q)}
              </Text>
            ) : null}
            {va < vb ? (
              <MushafVerse
                ayah={ayah}
                hidden={revealed != null && !revealed.has(n)}
                dimmed={focusFrom > 0 && (n < focusFrom || n > focusTo)}
                selected={selected === n}
                active={active === n}
                marked={marked === n}
                fontSize={fontSize}
                colors={colors}
                typography={typography}
                onPress={onPress}
                onReveal={onReveal}
                segs={tajweed?.[n]}
                isDark={isDark}
                stretch={plan}
                base={layout.bases[i]}
                from={va - layout.bases[i]}
                to={vb - layout.bases[i]}
              />
            ) : null}
          </React.Fragment>
        )
      })

    const face = { color: colors.quranText, fontSize, lineHeight, fontFamily: typography.arabicQuran }

    void revealedHere // read by the comparison below, not by the markup
    return (
      <View
        onLayout={(e: LayoutChangeEvent) => {
          const { y, height, width } = e.nativeEvent.layout
          onMeasure(group.page, y, height)
          if (byLine && Math.abs(width - boxW) > 0.5) setBoxW(width)
        }}
      >
        {/* The width of one tatweel at this size, measured once. */}
        {byLine && !tw ? (
          <Text
            style={[s.measure, { fontFamily: typography.arabicQuran, fontSize }]}
            onTextLayout={(e) => {
              const w = e.nativeEvent.lines[0]?.width ?? 0
              if (w > 0) {
                TATWEEL_W.set(fontSize, w / 20)
                setTw(w / 20)
              }
            }}
          >
            {TATWEEL.repeat(20)}
          </Text>
        ) : null}

        {lines ? (
          <View style={{ marginBottom: lineHeight * 0.45 }}>
            {lines.map((ln, i) => (
              <Text
                key={i}
                textBreakStrategy="simple"
                onTextLayout={(e) => { if (e.nativeEvent.lines.length > 1) overran(i) }}
                style={[
                  s.pageText,
                  face,
                  // Room to spare past the end, so the line never breaks again.
                  { width: boxW + LINE_SLACK, marginEnd: -LINE_SLACK },
                ]}
              >
                {spans(ln.start, ln.end, i)}
              </Text>
            ))}
          </View>
        ) : (
          <Text
            onTextLayout={byLine ? onPageLayout : undefined}
            // Android measured justified pages a line short now and then, and
            // the last line — the end of a verse and its number — was cut off.
            // The simple breaker measures and draws alike, and the spare room
            // below keeps a line that still overruns on the page.
            textBreakStrategy="simple"
            style={[
              s.pageText,
              face,
              Platform.OS === 'android'
                ? { paddingBottom: lineHeight, marginBottom: -lineHeight * 0.55 }
                : null,
            ]}
          >
            {spans(0, layout.flat.length, 0)}
          </Text>
        )}
      </View>
    )
  },
  /*
   * The default comparison would be right about every prop but one: the set
   * of uncovered verses is rebuilt on each reveal, so two identical sets are
   * never the same object — and its size counts the whole surah, so a verse
   * uncovered on page one would re-render page forty. Uncovering only ever
   * adds, so how many of *this page's* verses are uncovered is the whole of
   * what this page needs compared.
   */
  (a, b) =>
    a.group === b.group
    && a.marked === b.marked
    && a.active === b.active
    && a.selected === b.selected
    && a.fontSize === b.fontSize
    && a.lineHeight === b.lineHeight
    && a.colors === b.colors
    && a.typography === b.typography
    && a.onPress === b.onPress
    && a.onReveal === b.onReveal
    && a.onMeasure === b.onMeasure
    && (a.revealed == null) === (b.revealed == null)
    && a.revealedHere === b.revealedHere
    && a.focusFrom === b.focusFrom
    && a.focusTo === b.focusTo
    && a.tajweed === b.tajweed
    && a.isDark === b.isDark
)

/**
 * The screen itself.
 *
 * Kept separate from the default export below for a reason that is not
 * cosmetic: `useTokens()` here reads whatever theme is active *above* this
 * component in the tree, never the scope this component might go on to
 * render as its own child. The reader passes `theme`/`colors` down to
 * `MushafPage`, `MushafBar` and the rest as props rather than having each
 * read the context itself, so the one read that matters is this one — and
 * it has to happen inside the `<ThemeScope mode="light">` the export below
 * wraps it in, not above it.
 */
function QuranReaderContent() {
  const { surahId, ayah: askedAyah, memo, focusFrom: askedFrom, focusTo: askedTo } = useLocalSearchParams<{
    surahId: string
    /** A verse to open on, from a bookmark or from where reading stopped. */
    ayah?: string
    /** Opened for today's memorization share. */
    memo?: string
    /** A section opened from the memorization map: these verses stay clear
     *  and every other verse is blurred, until the reader lets it go. */
    focusFrom?: string
    focusTo?: string
  }>()
  const insets = useSafeAreaInsets()
  const { height: screenH } = useWindowDimensions()
  const router = useRouter()
  // Opened from a link or a notification there is no step back, and the
  // list of surahs is where the reader would have come from.
  const goBack = useGoBack('/(tabs)/surahs')
  const theme = useTokens()
  const { colors, radius, shadows, typography } = theme
  const lowEnd = useLowEndDevice()

  // RN 0.88 separates a component from what a ref to it holds: ScrollView
  // is the function that renders one, and ScrollViewInstance is the thing
  // scrollTo lives on. `useRef<ScrollView>` typed the ref as the component
  // itself, which carries no scroll methods.
  const scrollRef = useRef<ScrollViewInstance>(null)
  const listRef = useRef<FlatListInstance>(null)

  // Geometry used to approximate an ayah's position inside the flowing page.
  // Each onLayout y is relative to its own parent, so the three are summed.
  /** Where the page is scrolled to, so the creep carries on from there. */
  /**
   * The verse arrived at from outside, kept so the page can point it out.
   *
   * Landing in the middle of a page of unbroken text with nothing marked
   * leaves the reader to hunt for the verse they asked for, so it is lit the
   * same way a recited verse is, and goes quiet after a few seconds — long
   * enough to find, short enough not to be mistaken for something playing.
   */
  const [jumpedAyah, setJumpedAyah] = useState<number | null>(null)
  /** Guards against jumping a second time when the page re-renders. */
  const jumpDone = useRef(false)
  /**
   * How tall the block of verses measured.
   *
   * Held in state as well as in a ref because the jump below has to wait for
   * it, and a ref changing does not wake an effect.
   */
  const [bodyMeasured, setBodyMeasured] = useState(0)

  const scrollY = useRef(0)
  const pageY = useRef(0)
  const innerY = useRef(0)
  /** The written area's offset inside the frame — the frame has padding. */
  const bodyPadY = useRef(0)
  const bodyY = useRef(0)
  const bodyH = useRef(0)

  /**
   * How far down the scroll the pages begin.
   *
   * Four nested boxes between the top of the scroll and the first line of
   * text, each measured against its own parent, so the sum is the only way
   * to the absolute figure. The frame's padding used to be left out of it,
   * which put every reading position one frame's padding too far down.
   */
  const bodyTop = useCallback(
    () => pageY.current + innerY.current + bodyPadY.current + bodyY.current,
    []
  )

  const {
    fontSize, setFontSize, showTranslation, setShowTranslation,
    bookmarks, isBookmarked, markHere, removeBookmark, setLastRead,
    keepAwake, memorizeMode, setMemorizeMode, markPageRead, readerBrightness,
    repeatAyahCount, setRepeatAyahCount, repeatSurahCount, setRepeatSurahCount,
    autoScroll, setAutoScroll, autoScrollSpeed, setAutoScrollSpeed,
    khatmah, tafsirStyle, setTafsirStyle, tajweed, setTajweed,
  } = useQuranStore()
  const wirdMarked = useDaily((s) => (s.todayProgress()['wird'] ?? 0) > 0)
  const toggleWird = useDaily((s) => s.toggle)
  const noteWirdMark = useQuranStore((s) => s.noteWirdMark)

  // Today's memorization share, when the wird row opened the mushaf for it.
  const mem = useMemorize()
  const [memoOpen, setMemoOpen] = useState(memo === '1')
  const [focus, setFocus] = useState<{ from: number; to: number } | null>(() => {
    const a = Number(askedFrom)
    const b = Number(askedTo)
    return a > 0 && b >= a ? { from: a, to: b } : null
  })
  /** The focus card can be put away while the blur itself stays. */
  const [focusCard, setFocusCard] = useState(true)
  // Moving to another surah from inside the reader re-renders this screen
  // with new params: the focus follows them, so it never carries over.
  useEffect(() => {
    const a = Number(askedFrom)
    const b = Number(askedTo)
    setFocus(a > 0 && b >= a ? { from: a, to: b } : null)
    setFocusCard(true)
  }, [surahId, askedFrom, askedTo])
  const memoTotal = mem.plan ? (mem.total ?? scopeOf(mem.plan.scope, mem.plan.id).total) : 0
  const memoSpan = mem.plan && memoTotal > 0
    ? scopeSpan(mem.plan.scope, mem.plan.id, ...todaysRange(mem, memoTotal))
    : null
  const memoDone = markedToday(mem)

  const id = Number(surahId)
  const surahName = SURAH_NAMES[id] ?? `سورة ${id}`

  const [ayahs, setAyahs] = useState<QuranAyah[]>([])
  const [translations, setTranslations] = useState<QuranAyah[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAyah, setSelectedAyah] = useState<QuranAyah | null>(null)
  /** Where the reader last tapped an ayah; null means no tooltip is open. */
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null)
  /** What the docked panel is showing, if anything. */
  const [footer, setFooter] = useState<FooterContent | null>(null)
  /** The ayah the listen sheet is open for, if it is open. */
  const [listenFor, setListenFor] = useState<QuranAyah | null>(null)
  /** Index of the ayah nearest the top of the viewport, which is what the
   *  mushaf bar reports. Audio playback overrides it when it is running. */
  const [visibleIdx, setVisibleIdx] = useState(0)
  /*
   * Focus mode strips the chrome so only the page is left.
   *
   * Held here, where it is turned on, and mirrored into the store so the
   * player bar — which floats from its own place in the tree — goes with it.
   * A page with no header and a player still on it is not stripped.
   */
  const [focusMode, setFocusMode] = useState(false)
  const setGlobalFocus = useFocus((st) => st.set)
  useEffect(() => {
    setGlobalFocus(focusMode)
    // Left behind on the way out, so no other screen inherits it.
    return () => setGlobalFocus(false)
  }, [focusMode, setGlobalFocus])
  const [menuOpen, setMenuOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  /**
   * The pages coloured so far, by their place in the surah.
   *
   * Colouring the whole surah at once laid out thousands of runs before the
   * first one showed — Al-Baqarah froze. So only the page being read and its
   * neighbours are coloured, and more as the reader moves on; a page once
   * coloured stays so, so nothing shifts under the eye on the way back.
   */
  const [tajPages, setTajPages] = useState<ReadonlySet<number>>(() => new Set())
  /** True only while two fingers are on the page. */
  const [zooming, setZooming] = useState(false)
  /** The ayah queued for the share card, if the sheet asked for one. */
  const [shareAyah, setShareAyah] = useState<ShareAyah | null>(null)
  /** Ayat uncovered in memorisation mode, by number in surah. */
  const [revealed, setRevealed] = useState<Set<number>>(new Set())

  /**
   * Which ayah is on repeat. Kept in a store rather than here, because the
   * player at the root is what carries the repeat out and it keeps running
   * after this screen is closed.
   */
  // The chosen reciter, ayah by ayah — the mushaf's own voice, saved as it is heard.
  const voice = useAyahVoice(() =>
    showAlert(
      'تعذّر تشغيل الآية',
      'تأكد من الاتصال بالإنترنت، أو حمّل صوت القارئ للمصحف كله من الإعدادات.',
    )
  )
  const [surahListenOpen, setSurahListenOpen] = useState(false)

  useKeepAwakeWhile(keepAwake)
  useReaderBrightness(readerBrightness)
  const warmth = useNightShift()

  /** Pairing each ayah with its tafsir needs a row per ayah, so the flowing
   *  mushaf page is only used when the tafsir column is off. */
  const mushafMode = !showTranslation

  // Which ayah the reciter is currently on.
  const recitedAyah = useAyatTiming(id)
  const { playing } = usePlayer()

  /**
   * The verse the page is following.
   *
   * Normally the one being recited. In the teaching mode it stays on the
   * verse just read for as long as the silence lasts: playback is stopped
   * exactly on the boundary, so the playhead already reads as the verse
   * after, and the page would move on while the reader is still saying the
   * one before. The eye should be where the voice left it.
   */
  const activeAyahNum =
    voice.playing?.surah === id
      ? voice.playing.ayah
      : (recitedAyah ?? jumpedAyah)

  // The loop itself runs in GlobalPlayer, where it outlives this screen.


  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    const request = showTranslation && tafsirStyle !== 'muyassar'
      // The easy or simple tafsir under each ayah — falling back to the
      // simple one, then the Muyassar, wherever the chosen one cannot be had.
      ? getQuranSurah(id).then(async (surah) => {
          setAyahs(surah.ayahs)
          const easy = tafsirStyle === 'easy' ? await getEasySurah(id).catch(() => null) : null
          if (easy) {
            setTranslations(surah.ayahs.map((a) => ({ ...a, text: easy.get(a.numberInSurah)?.t ?? '' })))
            return
          }
          const plain = await getSimpleSurah('meaning', id).catch(() => null)
          if (plain) {
            setTranslations(surah.ayahs.map((a) => ({ ...a, text: plain[a.numberInSurah] ?? '' })))
          } else {
            const { translation } = await getQuranSurahWithTranslation(id)
            setTranslations(translation.ayahs)
          }
        })
      : showTranslation
      ? getQuranSurahWithTranslation(id).then(({ original, translation }) => {
          setAyahs(original.ayahs)
          setTranslations(translation.ayahs)
        })
      : getQuranSurah(id).then((surah) => {
          setAyahs(surah.ayahs)
          setTranslations([])
        })

    request
      .catch(() => setError('السورة دي لسه مش متحمّلة. حمّل المصحف من الإعدادات ← القراءة بدون إنترنت عشان يفتح من غير نت.'))
      .finally(() => setLoading(false))
  }, [id, showTranslation, tafsirStyle])

  useEffect(load, [load])




  useEffect(() => { setRevealed(new Set()) }, [id, memorizeMode])

  /** The surah as the printed book sets it: one group per mushaf page. */
  const pages = useMemo(() => cutIntoPages(ayahs), [ayahs])

  /**
   * Where each page ended up on screen, once it has been laid out.
   *
   * Measured rather than guessed. The page used to work out a verse's place
   * from how much text came before it in the whole surah, which drifts badly
   * over six hundred lines; a page knows its own top and height exactly, and
   * only the fifteen lines inside it are still estimated.
   */
  const pageBox = useRef<Record<number, Box | undefined>>({})
  const onPageMeasured = useCallback((page: number, y: number, h: number) => {
    pageBox.current[page] = { y, h }
    // Enough to send the one effect that waits on a measurement round again.
    setBodyMeasured((n) => (n === 0 ? 1 : n))
  }, [])

  /**
   * The pages' places, measured or reckoned — never a mix. See `pageBoxes`.
   *
   * Read fresh on every scroll rather than held: the measurements land in a
   * ref, which by design does not announce itself, and a list built once at
   * mount would still be the empty one long after the pages had reported in.
   */
  const boxesNow = useCallback(
    () => pageBoxes(pages, pageBox.current, bodyH.current),
    [pages]
  )

  /** Which page group a verse falls in, and where it sits inside it. */
  const placeOf = useCallback(
    (index: number) => {
      for (let gi = 0; gi < pages.length; gi++) {
        const group = pages[gi]
        if (index >= group.start && index < group.start + group.ayahs.length) {
          return { gi, group, within: group.fracs[index - group.start] }
        }
      }
      return null
    },
    [pages]
  )

  /**
   * Opens the page on the verse the caller asked for.
   *
   * In the flowing mushaf there is nothing to scroll *to* — the whole surah
   * is one block of text — so the verse's place is worked out the same way
   * the scroll handler works out which verse is in view, only backwards:
   * `ayahFractions` says how far down the block a verse begins, and the
   * block's own measurements turn that into an offset. The verse list has
   * real rows, so it just scrolls to the row.
   *
   * With no verse named, the surah's own mark is used. That is what a mark
   * is for: a surah that has one opens where it was left, however it was
   * reached — from the card outside, from the list of surahs, or from the
   * surah before it.
   *
   * It waits for the text and its measurements, and runs once: a reader who
   * scrolls away should not be dragged back by the next render.
   */
  useEffect(() => {
    if (jumpDone.current || loading || error) return

    const asked = Number(askedAyah)
    const wanted = Number.isFinite(asked) && asked >= 1
      ? asked
      : bookmarks.find((b) => b.surahId === id)?.ayahNum
    if (wanted == null || wanted < 1) return

    const index = ayahs.findIndex((a) => a.numberInSurah === wanted)
    if (index < 0) return

    const place = mushafMode ? placeOf(index) : null
    if (mushafMode && (!place || bodyH.current <= 0)) return // not laid out yet

    jumpDone.current = true
    setJumpedAyah(wanted)

    if (mushafMode && place) {
      const box = boxesNow()[place.gi]
      const y = Math.max(0, bodyTop() + box.y + place.within * box.h - 80)
      scrollY.current = y
      scrollRef.current?.scrollTo({ y, animated: true })
    } else if (!mushafMode) {
      try {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.2 })
      } catch {
        // A row that has not been measured yet; the list settles on its own.
      }
    }

    // Long enough to find the verse, short enough not to look like playback.
    const id = setTimeout(() => setJumpedAyah(null), 4000)
    return () => clearTimeout(id)
  }, [
    askedAyah, bookmarks, id, ayahs, placeOf, boxesNow, bodyTop,
    mushafMode, loading, error, bodyMeasured,
  ])

  /**
   * Keeps the heard ayah in view while the whole surah is being recited.
   *
   * Only for the surah: a single ayah was chosen from where it already is.
   */
  const followAyah = voice.session?.mode === 'surah' && voice.session.surah === id
    ? voice.session.ayah
    : null
  useEffect(() => {
    if (followAyah == null || loading || error) return
    const index = ayahs.findIndex((a) => a.numberInSurah === followAyah)
    if (index < 0) return
    if (mushafMode) {
      const place = placeOf(index)
      if (!place || bodyH.current <= 0) return
      const box = boxesNow()[place.gi]
      const y = Math.max(0, bodyTop() + box.y + place.within * box.h - 120)
      scrollY.current = y
      scrollRef.current?.scrollTo({ y, animated: true })
    } else {
      try {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.2 })
      } catch {
        // Not measured yet; the next ayah will try again.
      }
    }
  }, [followAyah, ayahs, mushafMode, placeOf, boxesNow, bodyTop, loading, error])

  /**
   * Creeps the page while reading.
   *
   * The page used to scroll itself to whichever verse was being recited,
   * which meant starting a recitation took the page away from wherever the
   * reader had it. Scrolling now belongs to reading and is asked for: it
   * moves at a steady pace the reader sets.
   *
   * The offset is kept rather than read back, so scrolling by hand simply
   * sets a new place to carry on from.
   *
   * It stands down while anything is playing. The pace of the page is set
   * by the reciter then, not by the setting, and a creep underneath that
   * only pulls the verse being recited off the screen. The setting stays
   * on: the moment the audio stops, reading carries on from where it is.
   */
  useEffect(() => {
    if (!autoScroll || playing || loading || error) return

    const TICK = 50
    const id = setInterval(() => {
      scrollY.current += (autoScrollSpeed * TICK) / 1000
      const y = scrollY.current
      if (mushafMode) scrollRef.current?.scrollTo({ y, animated: false })
      else listRef.current?.scrollToOffset({ offset: y, animated: false })
    }, TICK)

    return () => clearInterval(id)
  }, [autoScroll, autoScrollSpeed, mushafMode, playing, loading, error])

  const openAyahMenu = useCallback((ayah: QuranAyah, e?: GestureResponderEvent) => {
    setSelectedAyah(ayah)
    // An ayah is inline text with no frame to measure, so the touch point is
    // the only anchor available for the tooltip.
    const { pageX = 0, pageY = 0 } = e?.nativeEvent ?? {}
    setAnchor({ x: pageX, y: pageY })
  }, [])

  /** Hides the action bar but keeps the verse chosen, for what follows it. */
  const closeTooltip = useCallback(() => setAnchor(null), [])

  /** Puts the verse down as well — for a tap that asked for nothing. */
  const dismissAyah = useCallback(() => {
    setAnchor(null)
    setSelectedAyah(null)
  }, [])

  const handleBookmark = () => {
    if (!selectedAyah) return

    // The bar closes first. The tap is answered on the next frame either way,
    // and closing after the store write made the delay look like the flag's.
    closeTooltip()

    if (markedAyah === selectedAyah.numberInSurah) {
      removeBookmark(id, selectedAyah.numberInSurah)
      return
    }

    // One write for both the flag and the position — see `markHere`.
    markHere({
      surahId: id,
      ayahNum: selectedAyah.numberInSurah,
      surahName,
      ayahText: selectedAyah.text.slice(0, 60),
      // The page travels with the flag, so the khatmah can tell from it
      // how far through the mushaf the reader has reached.
      page: selectedAyah.page,
      savedAt: Date.now(),
    })

    // The mark is also the wird's answer: on or past today's last ayah, done.
    const outcome = noteWirdMark([id, selectedAyah.numberInSurah])
    if (outcome === 'done') {
      if (!wirdMarked) toggleWird('wird')
      setWirdJustDone(true)
    }
  }

  /**
   * Plays the verse there and then, once.
   *
   * A tap on استماع used to open the count first, which put a decision in
   * front of the ordinary case — most of the time the reader just wants to
   * hear the verse. The count is still there on a long press.
   */
  const handleListenAyah = () => {
    if (!selectedAyah) return
    const ayah = selectedAyah
    closeTooltip()
    void playAyah(ayah, Math.max(1, repeatAyahCount))
  }


  /** The long press: how many times over, before it plays. */
  const handleListenRepeat = () => {
    if (!selectedAyah) return
    setListenFor(selectedAyah)
    closeTooltip()
  }

  /**
   * Plays one ayah, `times` times over, and stops there.
   *
   * The catalogue has a file per surah, so this is the surah track seeked to
   * the ayah; useAyahLoop sends it back to the start for each further run and
   * pauses once the last one is through.
   */
  const playAyah = async (ayah: QuranAyah, times: number) => {
    setListenFor(null)
    await voice.play(id, ayah.numberInSurah, times)
  }

  /** The ayah the tafsir panel is open on, so switching style can reload it. */
  const [tafsirAyah, setTafsirAyah] = useState<number | null>(null)
  /**
   * The tafsir the panel's tabs are on. Kept apart from the reader's own
   * setting: that one also sets the tafsir printed under every ayah, and
   * changing it reloads the whole surah — which threw the reader back to the
   * first ayah on every tab. The tabs only ever reload the panel. Remembered
   * while the surah is open.
   */
  const [panelStyle, setPanelStyle] = useState<TafsirStyle | null>(null)

  /** Loads the tafsir for this ayah, in the chosen style, into the panel. */
  const showTafsir = async (ayahNum: number, style: TafsirStyle) => {
    setTafsirAyah(ayahNum)
    setPanelStyle(style)
    const simple = style === 'simple'
    setFooter({
      title: 'تفسير الآية ' + toArabicNum(ayahNum),
      // Which tafsir it is now shows on the tabs, so the line keeps to the surah.
      subtitle: surahName,
      body: '',
      loading: true,
    })
    const settle = (patch: Partial<FooterContent>) =>
      setFooter((f) => (f ? { ...f, loading: false, ...patch } : f))

    if (style === 'easy') {
      // Shipped inside the app: no connection needed, ever.
      const easy = await getEasyAyah(id, ayahNum).catch(() => null)
      settle(easy
        ? { easy, body: '' }
        : { body: 'الشرح «السهل جدًا» للسورة دي لسه بيتكتب. جرّب «مبسّط» أو «الميسّر» من التابات اللي فوق.' })
      return
    }

    if (simple) {
      try {
        const explanation = await getSimpleExplanation(id, ayahNum, true)
        settle({ explanation, body: '' })
      } catch {
        settle({
          body: 'الشرح المبسّط للسورة دي لسه مش متحمّل على جهازك. افتحه مرة وانت متصل بالنت، أو حمّله كله من الإعدادات ← القراءة بدون إنترنت.'
            + '\n\nاضغط تاب «الميسّر» فوق لو المصحف متحمّل.',
        })
      }
      return
    }
    try {
      const text = await getAyahTafsir(id, ayahNum)
      settle({ explanation: undefined, body: text || 'لا يتوفّر تفسير لهذه الآية.' })
    } catch {
      settle({
        explanation: undefined,
        body: 'التفسير محتاج نت، أو حمّل المصحف من الإعدادات ← القراءة بدون إنترنت عشان يشتغل من غير نت.',
      })
    }
  }

  const handleShowTafsir = async () => {
    if (!selectedAyah) return
    const ayahNum = selectedAyah.numberInSurah
    closeTooltip()
    await showTafsir(ayahNum, panelStyle ?? tafsirStyle)
  }

  /** A tab in the panel: the panel alone changes; the page stays where it is. */
  const switchPanelStyle = (next: TafsirStyle) => {
    if (tafsirAyah != null) void showTafsir(tafsirAyah, next)
  }

  /** Switched from the reader menu: the page's tafsir, remembered; an open panel follows. */
  const switchTafsirStyle = (next: TafsirStyle) => {
    setTafsirStyle(next)
    if (tafsirAyah != null) void showTafsir(tafsirAyah, next)
  }

  const handleAyahAction = (action: AyahAction) => {
    switch (action) {
      case 'listen': return handleListenAyah()
      case 'listenRepeat': return handleListenRepeat()
      case 'tafsir': return void handleShowTafsir()
      case 'bookmark': return handleBookmark()
      case 'share': return handleShare()
      case 'favorite': return handleFavorite()
      case 'memorized': return handleMemorized()
    }
  }

  /** «حفظتها»: marks the verse known by heart, or takes the mark back. */
  const handleMemorized = () => {
    if (!selectedAyah) return
    const n = selectedAyah.numberInSurah
    mem.setAyahs(id, n, n, !hifzOfSurah(mem, id).has(n))
  }

  /** «مفضلة»: the sheet, starting at this verse; the run can go on from there. */
  const handleFavorite = () => {
    if (!selectedAyah) return
    openSave({
      kind: 'ayah',
      surah: id,
      surahName,
      from: selectedAyah.numberInSurah,
      verses: ayahs.map((a) => ({ n: a.numberInSurah, text: a.text })),
    })
    closeTooltip()
  }

  const handleShare = () => {
    if (!selectedAyah) return
    // The card offers both an image and plain text, so the sheet hands over
    // to it rather than sharing straight away.
    setShareAyah({
      text: selectedAyah.text,
      numberInSurah: selectedAyah.numberInSurah,
      surahName,
    })
    closeTooltip()
  }

  /** The ayah the bar describes: whichever one is being recited, else the
   *  topmost visible one. */
  const markerAyah = useMemo(() => {
    if (activeAyahNum != null) {
      const playing = ayahs.find((a) => a.numberInSurah === activeAyahNum)
      if (playing) return playing
    }
    return ayahs[Math.min(visibleIdx, ayahs.length - 1)]
  }, [ayahs, activeAyahNum, visibleIdx])

  /**
   * Remembers how far the reading got.
   *
   * Taken from the verse under the eye. It used to be set to the first
   * verse the moment a surah opened and never moved, so the home screen
   * said "الآية ١" however far anyone had read.
   *
   * Held for a moment before writing: scrolling changes the verse
   * constantly, and each change would otherwise be a write to disk.
   */
  useEffect(() => {
    if (!markerAyah) return
    const timer = setTimeout(() => {
      setLastRead({
        surahId: id,
        ayahNum: markerAyah.numberInSurah,
        surahName,
        savedAt: Date.now(),
      })
    }, 1200)
    return () => clearTimeout(timer)
  }, [markerAyah?.numberInSurah, id, surahName, setLastRead])

  // A page counts as read once it has been the page under the reader's eye.
  useEffect(() => {
    if (markerAyah) markPageRead(markerAyah.page)
  }, [markerAyah?.page, markPageRead])

  const showBismillah = !NO_BISMILLAH.has(id) && id !== 1

  /*
   * The colours, laid on this surah's own text from the bundled map.
   *
   * Read through a deferred copy of the switch: the switch moves the moment
   * it is pressed, and the colouring is worked out after, at low priority, so
   * the screen never stops to wait for it.
   */
  const tajweedSoon = useDeferredValue(tajweed)
  const tajMap = useMemo(
    () => (tajweedSoon && ayahs.length ? tajweedFor(id, ayahs) : null),
    [tajweedSoon, id, ayahs],
  )

  // A different surah, or colouring turned off: start the coloured pages over.
  useEffect(() => { setTajPages(new Set()) }, [id, tajweed])

  /*
   * The page in view joins the coloured pages at once; the next, the one
   * before and the one after that follow one at a time, a beat apart, so no
   * single frame has to lay out more than one coloured page.
   */
  useEffect(() => {
    if (!tajMap || pages.length === 0) return
    const here = placeOf(Math.min(visibleIdx, Math.max(0, ayahs.length - 1)))?.gi ?? 0
    const order = [here, here + 1, here - 1, here + 2].filter((g) => g >= 0 && g < pages.length)
    const missing = order.find((g) => !tajPages.has(g))
    if (missing == null) return
    const add = () => setTajPages((had) => (had.has(missing) ? had : new Set(had).add(missing)))
    if (missing === here) { add(); return }
    const timer = setTimeout(add, 220)
    return () => clearTimeout(timer)
  }, [tajMap, visibleIdx, pages, placeOf, ayahs.length, tajPages])

  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  // Looser than the shared Arabic multiplier: with no frame or rules, the
  // space between lines is what separates the text instead.
  const lineHeight = fontSize * 2.15

  /**
   * Pinch resizes the page. The gesture reports scale relative to its own
   * start, so the size at gesture start is the base it multiplies.
   */
  const pinchBase = useRef(fontSize)
  /*
   * While the fingers move only the number on the badge changes; the page
   * takes the new size once, when they lift. Re-laying the whole surah on
   * every step of the pinch is what made resizing crawl.
   */
  const [pinchSize, setPinchSize] = useState(fontSize)
  const pinchNow = useRef(fontSize)
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onBegin(() => {
          pinchBase.current = fontSize
          pinchNow.current = fontSize
          setPinchSize(fontSize)
          setZooming(true)
        })
        .onUpdate((e) => {
          const next = Math.round(pinchBase.current * e.scale)
          const clamped = Math.max(typography.quranMin, Math.min(typography.quranMax, next))
          if (clamped !== pinchNow.current) {
            pinchNow.current = clamped
            setPinchSize(clamped)
          }
        })
        // Finalize rather than End: a gesture cancelled by lifting one
        // finger never ends, and the readout would be left on screen.
        .onFinalize(() => {
          setZooming(false)
          if (pinchNow.current !== fontSize) setFontSize(pinchNow.current)
        })
        .runOnJS(true),
    [fontSize, setFontSize, typography.quranMin, typography.quranMax]
  )

  /**
   * The surah before this one and the one after, at the ends of the page.
   *
   * Reading rarely stops on the last verse of a surah, and someone who opens
   * one from the middle of a list often wants the one just before it. Named
   * rather than a bare arrow, so it is clear which surah is meant.
   */
  const SurahStep = ({ to, label }: { to: number; label: string }) => {
    const name = SURAH_NAMES[to]
    if (!name) return null

    // Back is the way the text runs, on is against it.
    const back = to < id

    return (
      <PressableScale
        onPress={() => router.replace(`/quran/${to}` as never)}
        haptic="Light"
        scaleTo={0.97}
      >
        <View
          style={[
            s.surahStep,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderControl,
              borderRadius: radius.lg,
              ...shadows.sm,
            },
          ]}
        >
          {/* The surah's number in a small gold-ringed medallion, as on the plate. */}
          <View style={[s.stepNum, { borderColor: alpha(colors.primary, 0.55), backgroundColor: alpha(colors.primary, 0.08) }]}>
            <Text style={[s.stepNumTxt, { color: colors.primary }]}>{toArabicNum(to)}</Text>
          </View>
          <View style={s.stepText}>
            <Text style={[s.stepLabel, { color: colors.textSecondary }]}>{label}</Text>
            <Text
              style={[s.stepName, { color: colors.textPrimary, fontFamily: typography.arabicQuran }]}
            >
              سورة {name}
            </Text>
          </View>
          <View style={[s.stepGo, { backgroundColor: alpha(colors.primary, 0.12) }, back ? undefined : s.stepArrowFlip]}>
            <Icon name="arrow" size={16} color={colors.primary} />
          </View>
        </View>
      </PressableScale>
    )
  }

  const PrevSurah = () =>
    id > 1 ? <SurahStep to={id - 1} label="السورة السابقة" /> : null

  const NextSurah = () =>
    id < 114 ? <SurahStep to={id + 1} label="السورة التالية" /> : null

  /** Uncovers a verse hidden for memorisation. Stable, so the page holds. */
  const revealAyah = useCallback((ayahNum: number) => {
    setRevealed((prev) => new Set(prev).add(ayahNum))
  }, [])


  /**
   * The page itself, built once per change rather than once per render.
   *
   * While a recitation plays, the player reports its position several times
   * a second and every screen watching it re-renders. None of these elements
   * depend on the clock — only on which ayah is current, which changes once a
   * verse — so the tick finds the same elements already built and does nothing
   * with them.
   */
  /**
   * The verse flagged in this surah, if any.
   *
   * The page used to ask `isBookmarked` per verse, which made the whole
   * bookmark list a dependency below — so flagging a verse in *any* surah
   * rebuilt this one, all two hundred and eighty-six verses of it. There is
   * only ever one flag per surah, so a single number is the whole of what
   * the page needs to know.
   */
  const markedAyah = useMemo(
    () => bookmarks.find((b) => b.surahId === id)?.ayahNum ?? null,
    [bookmarks, id]
  )

  /**
   * Which verse the reader is attending to.
   *
   * Not tied to the little action bar being open: choosing "تفسير" or
   * "استمع" from it closes the bar, and the verse the explanation is about
   * used to go unmarked the moment it became the one thing on screen worth
   * marking. It stays lit now until the explanation is dismissed, or another
   * verse is tapped.
   */
  const selectedNum = selectedAyah?.numberInSurah ?? null

  /** A verse number, but only where it falls on the page being drawn. */
  const onPage = (group: MushafPageGroup, num: number | null) =>
    num != null && num >= group.first && num <= group.last ? num : null

  // ── Today's wird, as the page shows it ────────────────────────────────────

  /** The day's share of the khatmah, and how much of it is behind the eye. */
  const wirdTarget = Math.max(1, khatmah.dailyPages)
  const wirdDone = pagesToday(khatmah)
  const wirdPages = pagesReadToday(khatmah)

  /**
   * The page the day's share ended on, if it is known.
   *
   * Known from the day's own list, which is kept in the order the pages were
   * read. A khatmah carried over from before that list existed has only the
   * count, so there is no page to point at and the band is simply not drawn —
   * better than drawing it against a page that was never today's.
   */
  const wirdEndsOn =
    wirdPages.length >= wirdTarget ? wirdPages[wirdTarget - 1] : null

  /** Which of today's pages this one is, counting from one. 0 if it is not. */
  const wirdPlaceOf = (page: number) => wirdPages.indexOf(page) + 1

  /**
   * Says so, in the moment it happens.
   *
   * The band in the text is the record; this is the word while reading. It
   * fires only on the crossing — the reader who opens the mushaf with the
   * day already finished is not congratulated for opening it — and it goes
   * away on its own, because a reader who wants to carry on reading should
   * not have to put anything down first.
   */
  const [wirdJustDone, setWirdJustDone] = useState(false)
  const wirdWas = useRef<number | null>(null)
  // The wird is finished by a mark on its last ayah now — see handleBookmark —
  // not by a count of pages scrolled past.
  void wirdWas

  // Once marked, the word stays a moment longer and then gets out of the way.
  useEffect(() => {
    if (!wirdJustDone || !wirdMarked) return
    const timer = setTimeout(() => setWirdJustDone(false), 3000)
    return () => clearTimeout(timer)
  }, [wirdJustDone, wirdMarked])

  /** Puts the khatmah flag where the reading stopped and marks the day's wird. */
  const finishWirdHere = () => {
    if (markerAyah) {
      markHere({
        surahId: id,
        ayahNum: markerAyah.numberInSurah,
        surahName,
        ayahText: markerAyah.text.slice(0, 60),
        page: markerAyah.page,
        kind: 'khatmah',
        savedAt: Date.now(),
      })
    }
    if (!wirdMarked) toggleWird('wird')
  }

  const HeaderBtn = ({
    children, onPress, active = false, wide = false,
  }: {
    children: React.ReactNode
    onPress: () => void
    active?: boolean
    wide?: boolean
  }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.headerBtn,
          wide ? s.headerBtnWide : null,
          {
            borderRadius: radius.md,
            borderWidth,
            backgroundColor: active ? colors.primary : colors.surface,
            borderColor: active ? colors.primary : colors.border,
          },
        ]}
      >
        {children}
      </View>
    </PressableScale>
  )

  return (
    <Screen
      pattern={false}
      safeTop={false}
      // The whole page in the mushaf's own paper colour, not the ground picture.
      backdrop={<View style={[StyleSheet.absoluteFill, { backgroundColor: colors.quranPaper }]} />}
    >
      {/* ── Sticky glass header ──────────────────────────────────────────── */}
      {!focusMode ? (
      <View
        style={[
          s.header,
          {
            paddingTop: insets.top + 6,
            borderBottomWidth: borderWidth,
            borderBottomColor: colors.glassBorder,
            ...shadows.sm,
          },
        ]}
      >
        {!lowEnd ? (
          <BlurView
            intensity={colors.glassBlurIntensity}
            tint={colors.glassTint}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: lowEnd ? colors.surfaceSolid : colors.glassBackground },
          ]}
        />

        <View style={s.headerRow}>
          <HeaderBtn onPress={goBack}>
            <Icon name="arrow" size={19} color={colors.textPrimary} />
          </HeaderBtn>

          {/* One tap in. It used to live inside the options sheet, three taps
              down, which is three too many for the control a reader reaches
              for every time they settle in to read. */}
          <HeaderBtn onPress={() => setFocusMode(true)}>
            <Icon name="expand" size={17} color={colors.textPrimary} />
          </HeaderBtn>

          <View style={s.surahInfo}>
            <Text
              style={[
                s.surahNameHeader,
                { color: colors.textPrimary, fontSize: typography.subtitle },
              ]}
            >
              {surahName}
            </Text>
            <Text style={[s.surahSub, { color: colors.textSecondary }]}>
              {ayahs.length ? toArabicNum(ayahs.length) + ' آية' : 'سورة ' + toArabicNum(id)}
            </Text>
          </View>

          <View style={s.headerActions}>
            {/* The tajweed rules, beside the surah's name: what each one means
                while reading, in a panel that slides in from the left. */}
            <HeaderBtn wide active={legendOpen} onPress={() => setLegendOpen(true)}>
              <Icon name="read" size={15} color={legendOpen ? colors.textOnPrimary : colors.textPrimary} />
              <Text style={[s.headerBtnText, { color: legendOpen ? colors.textOnPrimary : colors.textPrimary }]}>
                التجويد
              </Text>
            </HeaderBtn>
            {/* Every reading option lives behind this one button — see
                ReaderMenu for why the row no longer carries five of them. */}
            <HeaderBtn wide active={menuOpen} onPress={() => setMenuOpen(true)}>
              <Icon
                name="options"
                size={16}
                color={menuOpen ? colors.textOnPrimary : colors.textPrimary}
              />
              <Text
                style={[
                  s.headerBtnText,
                  { color: menuOpen ? colors.textOnPrimary : colors.textPrimary },
                ]}
              >
                خيارات
              </Text>
            </HeaderBtn>
          </View>
        </View>
      </View>
      ) : null}

      {/* Pinned under the header: in a printed mushaf this strip is part of the
          page furniture, so it has to stay put while the text moves. */}
      {!loading && !error && mushafMode && !focusMode ? (
        <MushafBar
          surahName={surahName}
          ayah={markerAyah}
          theme={theme}
          wirdDone={wirdDone}
          wirdTarget={wirdTarget}
        />
      ) : null}

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loadingText, { color: colors.textSecondary }]}>
            جارٍ تحميل السورة…
          </Text>
        </View>
      ) : null}

      {error && !loading ? (
        <ErrorState message={error} onRetry={load} />
      ) : null}

      {/* Mushaf page — every ayah flows into the next, right to left. */}
      {!loading && !error && mushafMode ? (
        <GestureDetector gesture={pinch}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[s.pageScroll, { paddingBottom: insets.bottom + (voice.session ? 270 : 150) }]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={120}
          onScroll={(e) => {
            /*
             * Which verse is under the eye, read back out of the page the
             * reader is on. The pages measured themselves on layout, so the
             * page is exact and only the line inside it is estimated — a
             * verse rather than a surah's worth of drift.
             */
            const y = e.nativeEvent.contentOffset.y
            scrollY.current = y
            if (bodyH.current <= 0 || pages.length === 0) return
            // A little into the screen rather than its very top edge: the
            // verse being read is the one under the eye, not under the bar.
            const lo = ayahInView(pages, boxesNow(), y - bodyTop() + 72)
            setVisibleIdx((prev) => (prev === lo ? prev : lo))
          }}
        >
          <PrevSurah />

          <View
            onLayout={(e: LayoutChangeEvent) => { pageY.current = e.nativeEvent.layout.y }}
            style={[
              s.page,
              {
                backgroundColor: colors.quranPaper,
                borderColor: colors.quranPaperBorder,
                borderWidth,
                borderRadius: radius.lg,
                ...shadows.sm,
              },
            ]}
          >
            <View
              onLayout={(e: LayoutChangeEvent) => { innerY.current = e.nativeEvent.layout.y }}
              style={s.pageInner}
            >
              <PageFrame inset={4} />

              <View
                onLayout={(e: LayoutChangeEvent) => {
                  bodyPadY.current = e.nativeEvent.layout.y
                }}
                style={s.pageBody}
              >
                <SurahPlate name={surahName} count={ayahs.length} />

                {showBismillah ? (
                  <Text
                    style={[
                      s.bismillah,
                      {
                        color: colors.quranText,
                        fontSize,
                        lineHeight,
                        fontFamily: typography.arabicQuran,
                      },
                    ]}
                  >
                    {BISMILLAH}
                  </Text>
                ) : null}

                {/* The page itself: one continuous block of text */}
                <View
                  onLayout={(e: LayoutChangeEvent) => {
                    bodyY.current = e.nativeEvent.layout.y
                    bodyH.current = e.nativeEvent.layout.height
                    setBodyMeasured(e.nativeEvent.layout.height)
                  }}
                >
                  {pages.map((group, i) => (
                    <React.Fragment key={group.page}>
                      {i > 0 ? (
                        <PageRule
                          page={group.page}
                          place={wirdPlaceOf(group.page)}
                          target={wirdTarget}
                          theme={theme}
                        />
                      ) : null}

                      <MushafPage
                        group={group}
                        marked={onPage(group, markedAyah)}
                        active={onPage(group, activeAyahNum)}
                        selected={onPage(group, selectedNum)}
                        revealed={memorizeMode ? revealed : null}
                        focusFrom={focus?.from ?? 0}
                        focusTo={focus?.to ?? 0}
                        revealedHere={
                          memorizeMode
                            ? group.ayahs.reduce(
                              (n, a) => n + (revealed.has(a.numberInSurah) ? 1 : 0),
                              0
                            )
                            : 0
                        }
                        fontSize={fontSize}
                        lineHeight={lineHeight}
                        colors={colors}
                        typography={typography}
                        onPress={openAyahMenu}
                        onReveal={revealAyah}
                        onMeasure={onPageMeasured}
                        tajweed={tajPages.has(i) ? tajMap : null}
                        isDark={theme.isDark}
                      />

                      {/* The end of the day's share, marked where it fell. */}
                      {wirdEndsOn === group.page ? (
                        <WirdBand target={wirdTarget} theme={theme} />
                      ) : null}
                    </React.Fragment>
                  ))}
                </View>
              </View>
            </View>
          </View>

          <Text style={[s.pageHint, { color: colors.textSecondary }]}>
            {memorizeMode
              ? 'اضغط على الآية لكشفها'
              : 'اضغط على أي آية لحفظها أو مشاركتها  ·  قرّب بإصبعين لتكبير الخط'}
          </Text>

          <NextSurah />
        </ScrollView>
        </GestureDetector>
      ) : null}


      {/*
        The size, while it is being changed.
       *
       * Pinching gave no number at all, so there was no way to come back to
       * a size that had read well. The points are what the setting actually
       * holds; the percentage is against the size the page opens at, which
       * is the one most people judge "bigger" and "smaller" from.
       */}
      {zooming ? (
        <View pointerEvents="none" style={s.zoomWrap}>
          <View
            style={[
              s.zoomBadge,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: colors.border,
                borderRadius: radius.lg,
                ...shadows.lg,
              },
            ]}
          >
            <Text style={[s.zoomValue, { color: colors.textPrimary }]}>
              {toArabicNum(pinchSize)}
            </Text>
            <Text style={[s.zoomPercent, { color: colors.textSecondary }]}>
              {toArabicNum(Math.round((pinchSize / 24) * 100))}٪
            </Text>
          </View>
        </View>
      ) : null}

      {/* Memorising: how far the reader has got, and the three things they do. */}
      {memorizeMode && mushafMode && !focusMode && !loading && !error && ayahs.length ? (
        <View style={[s.wirdToastWrap, { bottom: insets.bottom + (voice.session ? 290 : 24) }]}>
          <View
            style={[
              s.memoBar,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: colors.borderControl,
                borderRadius: radius.lg,
                ...shadows.lg,
              },
            ]}
          >
            <View style={s.memoHead}>
              <Icon name="school" size={16} color={colors.secondary} />
              <View style={s.flexShrink}>
                <Text style={[s.wirdToastTitle, { color: colors.textPrimary }]}>وضع الحفظ</Text>
                <Text style={[s.wirdToastSub, { color: colors.textSecondary }]}>
                  {revealed.size >= ayahs.length
                    ? 'كشفت السورة كلها — ما شاء الله'
                    : `سمّع الآية في سرك، وبعدين اكشفها · ${toArabicNum(revealed.size)} من ${toArabicNum(ayahs.length)}`}
                </Text>
              </View>
              <PressableScale onPress={() => setMemorizeMode(false)} haptic="Light" scaleTo={0.9} accessibilityLabel="اقفل وضع الحفظ">
                <View style={s.wirdToastClose}>
                  <Icon name="x" size={15} color={colors.textSecondary} />
                </View>
              </PressableScale>
            </View>
            <View style={[s.memoTrack, { backgroundColor: alpha(colors.textSecondary, 0.15) }]}>
              <View
                style={{
                  width: `${Math.round((revealed.size / ayahs.length) * 100)}%`,
                  height: '100%',
                  borderRadius: 3,
                  backgroundColor: colors.secondary,
                }}
              />
            </View>
            <View style={s.memoBtns}>
              <PressableScale
                style={s.flex1}
                onPress={() => {
                  const from = Math.min(visibleIdx, ayahs.length - 1)
                  const next =
                    ayahs.slice(Math.max(0, from)).find((a) => !revealed.has(a.numberInSurah))
                    ?? ayahs.find((a) => !revealed.has(a.numberInSurah))
                  if (next) revealAyah(next.numberInSurah)
                }}
                haptic="Light"
                scaleTo={0.95}
                disabled={revealed.size >= ayahs.length}
              >
                <View style={[s.memoBtn, { backgroundColor: colors.primary, borderRadius: radius.md, opacity: revealed.size >= ayahs.length ? 0.5 : 1 }]}>
                  <Icon name="read" size={15} color={colors.textOnPrimary} />
                  <Text style={[s.wirdToastMarkTxt, { color: colors.textOnPrimary }]}>اكشف الآية الجاية</Text>
                </View>
              </PressableScale>
              <PressableScale onPress={() => setRevealed(new Set())} haptic="Light" scaleTo={0.95}>
                <View style={[s.memoBtn, { borderWidth: 1, borderColor: colors.borderControl, borderRadius: radius.md }]}>
                  <Icon name="repeat" size={15} color={colors.textPrimary} />
                  <Text style={[s.wirdToastMarkTxt, { color: colors.textPrimary }]}>غطّي تاني</Text>
                </View>
              </PressableScale>
            </View>
          </View>
        </View>
      ) : null}

      {/* The section in focus from the memorization map, and letting it go. */}
      {focus && focusCard && !loading && !error ? (
        <View style={[s.wirdToastWrap, { bottom: insets.bottom + (voice.session ? 290 : 110) }]}>
          <View
            style={[
              s.wirdToast,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: alpha(colors.primary, 0.45),
                borderRadius: radius.lg,
                ...shadows.lg,
              },
            ]}
          >
            <Icon name="memorize" size={18} color={colors.primary} />
            <View style={s.flexShrink}>
              <Text style={[s.wirdToastTitle, { color: colors.textPrimary }]}>
                تركيز على مقطع الحفظ
              </Text>
              <Text style={[s.wirdToastSub, { color: colors.textSecondary }]}>
                {surahName}: الآيات {toArabicNum(focus.from)}–{toArabicNum(focus.to)} · الباقي مظلّل
              </Text>
            </View>
            {/* Straight to the listening sheet, already set to this section. */}
            <PressableScale
              onPress={() => setSurahListenOpen(true)}
              haptic="Light"
              scaleTo={0.9}
              accessibilityLabel="اسمع المقطع"
            >
              <View style={[s.wirdToastMark, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.md }]}>
                <Icon name="headphones" size={16} color={colors.primary} />
              </View>
            </PressableScale>
            <PressableScale onPress={() => setFocus(null)} haptic="Light" scaleTo={0.9}>
              <View style={[s.wirdToastMark, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.md }]}>
                <Text style={[s.wirdToastMarkTxt, { color: colors.primary }]}>إظهار الكل</Text>
              </View>
            </PressableScale>
            <PressableScale
              onPress={() => setFocusCard(false)}
              haptic="Light"
              scaleTo={0.9}
              accessibilityLabel="إغلاق"
            >
              <View style={s.wirdToastClose}>
                <Icon name="x" size={16} color={colors.textSecondary} />
              </View>
            </PressableScale>
          </View>
        </View>
      ) : null}

      {/* Today's memorization share: which ayat, and the mark for having them. */}
      {memoOpen && memoSpan && !loading && !error ? (
        <View style={[s.wirdToastWrap, { bottom: insets.bottom + (voice.session ? 290 : 110) }]}>
          <View
            style={[
              s.wirdToast,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: colors.borderControl,
                borderRadius: radius.lg,
                ...shadows.lg,
              },
            ]}
          >
            <Icon name={memoDone ? 'check' : 'school'} size={16} color={colors.secondary} />
            <View style={s.flexShrink}>
              <Text style={[s.wirdToastTitle, { color: colors.textPrimary }]}>
                {memoDone ? 'حفظت حصة النهارده' : 'حصة الحفظ النهارده'}
              </Text>
              <Text style={[s.wirdToastSub, { color: colors.textSecondary }]}>
                {memoSpan.from[0] === memoSpan.to[0]
                  ? `${SURAH_NAMES[memoSpan.from[0]]}: آية ${toArabicNum(memoSpan.from[1])}–${toArabicNum(memoSpan.to[1])}`
                  : `من ${SURAH_NAMES[memoSpan.from[0]]} ${toArabicNum(memoSpan.from[1])} لـ${SURAH_NAMES[memoSpan.to[0]]} ${toArabicNum(memoSpan.to[1])}`}
              </Text>
            </View>
            {!memoDone ? (
              <PressableScale
                onPress={() => { mem.toggleToday(memoTotal); toggleWird('memorize') }}
                haptic="Medium"
                scaleTo={0.9}
              >
                <View style={[s.wirdToastMark, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
                  <Text style={[s.wirdToastMarkTxt, { color: colors.textOnPrimary }]}>حفظتها</Text>
                </View>
              </PressableScale>
            ) : null}
            <PressableScale onPress={() => setMemoOpen(false)} haptic="Light" scaleTo={0.9}>
              <View style={s.wirdToastClose}>
                <Icon name="x" size={14} color={colors.textSecondary} />
              </View>
            </PressableScale>
          </View>
        </View>
      ) : null}

      {/* The day's share, finished just now, said while the page is open. */}
      {wirdJustDone && !loading && !error ? (
        <View style={[s.wirdToastWrap, { bottom: insets.bottom + 110 }]}>
          <View
            style={[
              s.wirdToast,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: alpha(colors.secondary, 0.55),
                borderRadius: radius.lg,
                ...shadows.lg,
              },
            ]}
          >
            <Icon name={wirdMarked ? 'check' : 'quranWird'} size={16} color={colors.secondary} />
            <View style={s.flexShrink}>
              <Text style={[s.wirdToastTitle, { color: colors.textPrimary }]}>
                كده خلّصت وردك النهارده
              </Text>
              <Text style={[s.wirdToastSub, { color: colors.textSecondary }]}>
                علّمنا مكانك — بكرة تبدأ من الآية اللي بعدها
              </Text>
            </View>
            {/* Reaching the count only opens the mark to being given — this
                is the tap that gives it, and leaves the flag where reading stopped. */}
            {!wirdMarked ? (
              <>
                <PressableScale onPress={finishWirdHere} haptic="Medium" scaleTo={0.9}>
                  <View
                    style={[
                      s.wirdToastMark,
                      { backgroundColor: colors.primary, borderRadius: radius.md },
                    ]}
                  >
                    <Text style={[s.wirdToastMarkTxt, { color: colors.textOnPrimary }]}>علّم هنا</Text>
                  </View>
                </PressableScale>
                <PressableScale onPress={() => setWirdJustDone(false)} haptic="Light" scaleTo={0.9}>
                  <View style={s.wirdToastClose}>
                    <Icon name="x" size={14} color={colors.textSecondary} />
                  </View>
                </PressableScale>
              </>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* A warm wash for night reading. It sits above the page but takes no
          touches, so reading and tapping carry on underneath it. */}
      {warmth > 0 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: NIGHT_TINT, opacity: warmth },
          ]}
        />
      ) : null}

      {/* The only way back out of focus mode, kept deliberately small. */}
      <AyahShareCard
        ayah={shareAyah}
        visible={shareAyah != null}
        onClose={() => setShareAyah(null)}
      />

      {focusMode ? (
        <View style={[s.focusExitWrap, { top: insets.top + 8 }]}>
          <PressableScale onPress={() => setFocusMode(false)} haptic="Light" scaleTo={0.9}>
            <View
              style={[
                s.focusExit,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Icon name="x" size={16} color={colors.textPrimary} />
              <Text style={[s.focusExitText, { color: colors.textPrimary }]}>
                إنهاء التركيز
              </Text>
            </View>
          </PressableScale>
        </View>
      ) : null}

      {/* Tafsir view — one ayah per row so each keeps its explanation. */}
      {!loading && !error && !mushafMode ? (
        <FlatList
          ref={listRef}
          data={ayahs}
          keyExtractor={(item) => String(item.numberInSurah)}
          contentContainerStyle={[s.listContent, { paddingBottom: insets.bottom + (voice.session ? 270 : 150) }]}
          showsVerticalScrollIndicator={false}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item, index }) => (
            <AyahRow
              ayah={item}
              translation={translations[index]}
              fontSize={fontSize}
              isBookmarked={isBookmarked(id, item.numberInSurah)}
              isActive={activeAyahNum === item.numberInSurah}
              isSelected={anchor != null && selectedAyah?.numberInSurah === item.numberInSurah}
              dimmed={!!focus && (item.numberInSurah < focus.from || item.numberInSurah > focus.to)}
              theme={theme}
              onPress={openAyahMenu}
            />
          )}
          ListFooterComponent={<NextSurah />}
          ListHeaderComponent={
            <View style={s.listHeader}>
              <PrevSurah />
              <SurahBand name={surahName} count={ayahs.length} theme={theme} />
              {showBismillah ? (
                <Text
                  style={[
                    s.bismillah,
                    {
                      color: colors.quranText,
                      fontSize,
                      lineHeight,
                      fontFamily: typography.arabicQuran,
                    },
                  ]}
                >
                  {BISMILLAH}
                </Text>
              ) : null}
            </View>
          }
        />
      ) : null}

      {/* The actions for the tapped ayah, pinned beside the tap. A backdrop
          catches the next touch so the bar closes without stealing the page. */}
      {anchor && selectedAyah ? (
        <>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={dismissAyah}
            accessibilityLabel="إغلاق قائمة الآية"
          />
          <AyahTooltip
            anchor={anchor}
            bookmarked={isBookmarked(id, selectedAyah.numberInSurah)}
            memorized={hifzOfSurah(mem, id).has(selectedAyah.numberInSurah)}
            listening={voice.loading}
            onAction={handleAyahAction}
          />
        </>
      ) : null}

      <ReaderMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        fontSize={fontSize}
        minFontSize={typography.quranMin}
        maxFontSize={typography.quranMax}
        onFontSize={setFontSize}
        showTranslation={showTranslation}
        onShowTranslation={setShowTranslation}
        tafsirStyle={tafsirStyle}
        onTafsirStyle={switchTafsirStyle}
        memorizeMode={memorizeMode}
        onMemorizeMode={setMemorizeMode}
        tajweed={tajweed}
        onTajweed={setTajweed}
        onTajweedLegend={() => {
          setMenuOpen(false)
          setLegendOpen(true)
        }}
        onFocusMode={() => setFocusMode(true)}
        autoScroll={autoScroll}
        onAutoScroll={setAutoScroll}
        autoScrollSpeed={autoScrollSpeed}
        onAutoScrollSpeed={setAutoScrollSpeed}
        onListenSurah={() => {
          setMenuOpen(false)
          setSurahListenOpen(true)
        }}
        onTest={() => {
          setMenuOpen(false)
          // The surah travels with it, so the test only offers the
          // divisions this surah actually falls in.
          router.push(`/quran/test?surah=${id}` as never)
        }}
      />

      <TajweedLegend visible={legendOpen} onClose={() => setLegendOpen(false)} />

      <ListenPicker
        visible={listenFor != null}
        ayahNum={listenFor?.numberInSurah ?? 0}
        current={repeatAyahCount}
        onConfirm={(times) => {
          setRepeatAyahCount(times)
          if (listenFor) void playAyah(listenFor, times)
        }}
        onClose={() => setListenFor(null)}
      />

      <SurahListenSheet
        visible={surahListenOpen}
        surahName={surahName}
        hereAyah={ayahs[Math.min(visibleIdx, Math.max(0, ayahs.length - 1))]?.numberInSurah ?? 1}
        ayahCount={ayahs.length}
        section={focus}
        ayahTimes={Math.max(1, repeatAyahCount)}
        surahTimes={repeatSurahCount}
        onStart={({ from, to, ayahTimes, surahTimes }) => {
          setSurahListenOpen(false)
          setRepeatAyahCount(ayahTimes)
          setRepeatSurahCount(surahTimes)
          void voice.playSurah(id, { from, to, ayahTimes, surahTimes })
        }}
        onClose={() => setSurahListenOpen(false)}
      />

      {/* The listening card, for as long as Al-Husary is reciting. */}
      {voice.session && voice.session.surah === id && !footer ? (
        <AyahListenCard
          session={voice.session}
          surahName={surahName}
          ayahCount={ayahs.length || voice.session.to}
          onToggle={() => (voice.session?.paused ? voice.resume() : voice.pause())}
          onSkip={voice.skip}
          onAyahTimes={(n) => { voice.setAyahTimes(n); setRepeatAyahCount(n) }}
          onRangeTimes={(n) => { voice.setRangeTimes(n); setRepeatSurahCount(n) }}
          onClose={voice.stop}
        />
      ) : null}

      {/* Whatever an action produced, docked below the page. */}
      {footer ? (
        <AyahFooter
          content={footer}
          onClose={() => { setFooter(null); setSelectedAyah(null); setTafsirAyah(null) }}
          tafsirStyle={panelStyle ?? tafsirStyle}
          // Only while it is a tafsir that is open — the tabs belong to it.
          onTafsirStyle={tafsirAyah != null ? switchPanelStyle : undefined}
        />
      ) : null}
    </Screen>
  )
}

/**
 * The one screen that reads against paper rather than against the app's own
 * dark ground — a lit mushaf, not a glowing one — so it keeps its own light
 * scope regardless of what the rest of the app is set to. See the note on
 * `QuranReaderContent` for why the scope lives out here and not inside it.
 */
export default function QuranReaderScreen() {
  return (
    <ThemeScope mode="light">
      <StatusBar style="dark" />
      <QuranReaderContent />
    </ThemeScope>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pieces
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The strip a printed mushaf carries across the top of every page: which surah
 * you are in, the page number, and the juz / hizb it falls in.
 */
function MushafBar({
  surahName, ayah, theme, wirdDone, wirdTarget,
}: {
  surahName: string
  ayah?: QuranAyah
  theme: Theme
  /** Pages of the khatmah read today, and how many the day asks for. */
  wirdDone: number
  wirdTarget: number
}) {
  const { colors, radius } = theme
  const wirdOver = wirdDone >= wirdTarget
  return (
    <View
      style={[
        s.mushafBar,
        { borderBottomColor: colors.quranPaperBorder, backgroundColor: colors.quranPaper },
      ]}
    >
      <Text
        style={[s.mushafBarSurah, { color: colors.quranOrnament }]}
      >
        {'سُورَةُ '}{surahName}
      </Text>

      {/* Position markers travel together on the left, the page number set in
          its own cartouche so the eye finds it without reading the line. */}
      <View style={s.mushafBarLeft}>
        <Text
          style={[s.mushafBarPlace, { color: colors.quranOrnament }]}
        >
          {ayah
            ? 'الجزء ' + toArabicNum(ayah.juz)
              + ' · الحزب ' + toArabicNum(hizbOf(ayah.hizbQuarter))
              + ' · الربع ' + toArabicNum(rubOf(ayah.hizbQuarter))
            : ''}
        </Text>

        {/* Today's share of the khatmah, where the reader is already looking
            for the page number — the two are the same question. */}
        <View
          style={[
            s.wirdBadge,
            {
              borderColor: alpha(colors.secondary, wirdOver ? 0.55 : 0.35),
              backgroundColor: wirdOver ? alpha(colors.secondary, 0.14) : 'transparent',
              borderRadius: radius.sm,
            },
          ]}
        >
          {wirdOver ? <Icon name="check" size={10} color={colors.secondary} /> : null}
          <Text style={[s.wirdBadgeText, { color: colors.secondary }]}>
            {wirdOver
              ? 'وردك'
              : toArabicNum(wirdDone) + '/' + toArabicNum(wirdTarget)}
          </Text>
        </View>

        <View
          style={[
            s.pageBadge,
            {
              borderColor: alpha(colors.quranOrnament, 0.45),
              borderRadius: radius.sm,
            },
          ]}
        >
          <Text style={[s.pageBadgeNum, { color: colors.quranOrnament }]}>
            {ayah ? toArabicNum(ayah.page) : '—'}
          </Text>
        </View>
      </View>
    </View>
  )
}

/**
 * Where one mushaf page ends and the next begins.
 *
 * The book has this line whether or not anything is drawn for it, and the
 * reader now needs to see it: the khatmah is counted in pages, so "how much
 * of today is done" is only answerable if the pages are visible. It carries
 * its number, and — while today's share is unfinished — which of that share
 * this page is.
 */
function PageRule({
  page, place, target, theme,
}: {
  page: number
  /** Which of today's pages this one is, from one. 0 if it is not one. */
  place: number
  target: number
  theme: Theme
}) {
  const { colors, radius } = theme
  const counts = place > 0 && place <= target

  return (
    <View style={s.rule}>
      <View style={[s.ruleLine, { backgroundColor: alpha(colors.quranOrnament, 0.3) }]} />
      <View
        style={[
          s.ruleBadge,
          {
            borderColor: alpha(colors.quranOrnament, 0.4),
            borderRadius: radius.sm,
          },
        ]}
      >
        <Text style={[s.ruleText, { color: colors.quranOrnament }]}>
          {'صفحة '}{toArabicNum(page)}
        </Text>
        {counts ? (
          <Text style={[s.ruleWird, { color: colors.secondary }]}>
            {'· وردك '}{toArabicNum(place)}{' من '}{toArabicNum(target)}
          </Text>
        ) : null}
      </View>
      <View style={[s.ruleLine, { backgroundColor: alpha(colors.quranOrnament, 0.3) }]} />
    </View>
  )
}

/**
 * The end of today's share, on the page where it fell.
 *
 * The reader asked to be told while reading rather than afterwards on a card
 * somewhere else, and this is the honest place to say it: after the last
 * verse of the page that finished the wird. It is a note, not a wall — the
 * text carries straight on underneath for anyone who wants to keep going.
 */
function WirdBand({ target, theme }: { target: number; theme: Theme }) {
  const { colors, radius } = theme
  return (
    <View style={s.wirdBand}>
      <View style={[s.wirdLine, { backgroundColor: alpha(colors.secondary, 0.45) }]} />
      <View
        style={[
          s.wirdPill,
          {
            backgroundColor: alpha(colors.secondary, 0.14),
            borderColor: alpha(colors.secondary, 0.5),
            borderRadius: radius.md,
          },
        ]}
      >
        <Icon name="check" size={13} color={colors.secondary} />
        <Text style={[s.wirdText, { color: colors.secondary }]}>
          {'تمّ وردك اليوم · '}{toArabicNum(target)}
          {target === 1 ? ' صفحة' : target === 2 ? ' صفحتان' : ' صفحات'}
        </Text>
      </View>
      <View style={[s.wirdLine, { backgroundColor: alpha(colors.secondary, 0.45) }]} />
    </View>
  )
}

/** The surah title that opens a mushaf page — type only, no frame. */
function SurahBand({ name, count, theme }: { name: string; count: number; theme: Theme }) {
  const { colors, typography } = theme
  return (
    <View style={s.band}>
      <Text
        style={[s.bandTitle, { color: colors.secondary, fontSize: typography.title }]}
      >
        {name}
      </Text>
      {count > 0 ? (
        <Text style={[s.bandMeta, { color: colors.textSecondary }]}>
          {toArabicNum(count)} آية
        </Text>
      ) : null}
    </View>
  )
}

interface AyahRowProps {
  ayah: QuranAyah
  translation?: QuranAyah
  fontSize: number
  isBookmarked: boolean
  isActive: boolean
  /** The row the open sheet is about. */
  isSelected: boolean
  /** Outside the section in focus from the memorization map. */
  dimmed?: boolean
  theme: Theme
  onPress: (ayah: QuranAyah, e?: GestureResponderEvent) => void
}

/** One ayah with its tafsir underneath — used only in tafsir view. */
const AyahRow = React.memo(function AyahRow({
  ayah, translation, fontSize, isBookmarked, isActive, isSelected, dimmed = false, theme, onPress,
}: AyahRowProps) {
  const { colors, radius, typography } = theme

  return (
    <TouchableOpacity
      onPress={(e) => onPress(ayah, e)}
      onLongPress={(e) => onPress(ayah, e)}
      delayLongPress={350}
      activeOpacity={0.75}
    >
      <View
        style={[
          s.ayahWrap,
          // Outside the section in focus: faded right back.
          dimmed && !isSelected && { opacity: 0.22 },
          isActive && {
            backgroundColor: colors.ayahHighlight,
            borderRadius: radius.md,
          },
          // Set after the recitation tint so a tapped row reads as tapped even
          // while that same row is being recited.
          isSelected && {
            backgroundColor: alpha(colors.primary, 0.14),
            borderRadius: radius.md,
          },
        ]}
      >
        {isActive ? (
          <View
            style={[s.activeRail, { backgroundColor: colors.primary, borderRadius: radius.xs }]}
          />
        ) : null}

        <Text
          style={[
            s.ayahText,
            {
              color: colors.quranText,
              fontSize,
              lineHeight: fontSize * 2.15,
              fontFamily: typography.arabicQuran,
            },
          ]}
        >
          {forDisplay(ayah.text)}
          <Text
            style={{
              color: isBookmarked ? colors.primary : colors.secondary,
              fontSize: fontSize * 0.74,
              fontWeight: '700',
            }}
          >
            {' '}{ayahBracket(ayah.numberInSurah)}
          </Text>
          {/* The same mark the mushaf page sets, so a verse flagged in one
              view is recognisable in the other. */}
          {isBookmarked ? (
            <Text>
              {' '}
              <Icon name="bookmarkFilled" size={Math.round(fontSize * 0.9)} color={colors.primary} />
            </Text>
          ) : null}
        </Text>

        {translation ? (
          <Text
            style={[
              s.translationText,
              {
                color: colors.textSecondary,
                fontSize: Math.max(13, fontSize - 7),
                lineHeight: Math.max(13, fontSize - 7) * 1.7,
              },
            ]}
          >
            {translation.text}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  )
})

const s = StyleSheet.create({
  header: { zIndex: 10, overflow: 'hidden' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  headerBtn: {
    height: 38,
    minWidth: 38,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headerBtnWide: { paddingHorizontal: 12 },
  headerBtnText: { fontSize: 12, fontWeight: '700' },
  fontBtn: { fontSize: 15, fontWeight: '700' },
  surahInfo: { flex: 1, alignItems: 'center' },
  surahNameHeader: { fontWeight: '700' },
  surahSub: { fontSize: 11, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 5 },

  // ── Mushaf page ───────────────────────────────────────────────────────────
  // No frame and no card: the text runs the full width of the screen, with
  // only a hairline gutter so Arabic glyphs never clip at the edges.
  pageScroll: { paddingHorizontal: 8, paddingTop: 8 },
  tajChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 8 },
  tajChipTxt: { fontSize: 12, fontWeight: '700' },
  // The sheet carries its own colour and hairline, so the text sits on paper
  // rather than straight on the screen background.
  page: { overflow: 'hidden' },
  pageInner: {},
  // Side padding lives here, not on the sheet, so the bar can run edge to edge.
  // Clears the ornamental frame and its corner marks on every side.
  pageBody: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },

  // ── Mushaf bar ───────────────────────────────────────────────────
  mushafBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  mushafBarSurah: { fontSize: 13, fontWeight: '700', flexShrink: 1 },

  // Juz, hizb and page read as one cluster, so they share a row and sit
  // together at the end of the bar rather than straddling it.
  // The wird badge joined this cluster, so on a narrow phone the division
  // markers give way first: they are the one part the page itself repeats.
  mushafBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  mushafBarPlace: { fontSize: 11, fontWeight: '600', opacity: 0.85, flexShrink: 1 },
  pageBadge: {
    minWidth: 23,
    paddingHorizontal: 5,
    paddingVertical: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pageBadgeNum: { fontSize: 12, fontWeight: '700' },
  wirdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: StyleSheet.hairlineWidth,
  },
  wirdBadgeText: { fontSize: 11, fontWeight: '800' },

  measure: { position: 'absolute', opacity: 0, top: 0, start: 0 },
  pageText: {
    textAlign: PAGE_ALIGN,
    writingDirection: 'rtl',
  },

  // The seam between two mushaf pages, and the end of the day's share.
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 14,
  },
  ruleLine: { flex: 1, height: StyleSheet.hairlineWidth },
  ruleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ruleText: { fontSize: 11, fontWeight: '700' },
  ruleWird: { fontSize: 11, fontWeight: '800' },

  wirdBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 4,
  },
  wirdLine: { flex: 1, height: StyleSheet.hairlineWidth },
  wirdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  wirdText: { fontSize: 12, fontWeight: '800' },

  wirdToastWrap: { position: 'absolute', start: 16, end: 16, alignItems: 'center' },
  wirdToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    maxWidth: 420,
  },
  wirdToastTitle: { fontSize: 14, fontWeight: '800', textAlign: 'left' },
  wirdToastSub: { fontSize: 11, marginTop: 2, textAlign: 'left' },
  wirdToastMark: { paddingHorizontal: 14, paddingVertical: 8 },
  wirdToastMarkTxt: { fontSize: 13, fontWeight: '800' },
  wirdToastClose: { padding: 6 },
  flexShrink: { flexShrink: 1 },
  pageHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 16,
    lineHeight: 17,
  },

  // ── Focus mode ────────────────────────────────────────────────────────────
  // `start`, not `left`: the app forces RTL, where every `left` is swapped
  // behind your back. This one happened to land correctly by being mirrored
  // twice; saying what is meant costs nothing and survives the next edit.
  focusExitWrap: { position: 'absolute', start: 14 },
  focusExit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 11,
  },
  memoBar: { width: '100%', borderWidth: 1, padding: 12, gap: 10 },
  memoHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  memoTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  memoBtns: { flexDirection: 'row', gap: 8 },
  memoBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14 },
  flex1: { flex: 1 },
  focusExitText: { fontSize: 12, fontWeight: '700', lineHeight: 17 },

  // ── Surah title ───────────────────────────────────────────────────────────
  band: { alignItems: 'center', gap: 6, marginBottom: 22 },
  bandTitle: { fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  bandMeta: { fontSize: 11 },

  bismillah: { textAlign: 'center', marginBottom: 18 },

  // ── Tafsir view ───────────────────────────────────────────────────────────
  listContent: { paddingHorizontal: 8 },
  zoomWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBadge: {
    minWidth: 96,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  zoomValue: { fontSize: 34, fontWeight: '800', lineHeight: 40 },
  zoomPercent: { fontSize: 12, fontWeight: '600', marginTop: 2 },

  surahStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginHorizontal: 12,
    marginVertical: 12,
    borderWidth: 1,
  },
  stepNum: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepNumTxt: { fontSize: 15, fontWeight: '800' },
  stepGo: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1 },
  stepLabel: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  stepName: { fontSize: 20, lineHeight: 34, textAlign: 'left' },
  stepArrowFlip: { transform: [{ rotate: '180deg' }] },
  listHeader: { paddingTop: 24 },
  ayahWrap: { paddingVertical: 18, paddingHorizontal: 8 },
  activeRail: { position: 'absolute', top: 18, bottom: 18, right: 0, width: 3 },
  ayahText: { textAlign: 'left', writingDirection: 'rtl' },
  translationText: { textAlign: 'left', marginTop: 14 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13 },

})
