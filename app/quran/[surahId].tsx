import React, {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react'
import {
  ActivityIndicator, Alert, FlatList, Platform,
  Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View,
  type GestureResponderEvent, type LayoutChangeEvent, type TextStyle,
  type ScrollViewInstance, type FlatListInstance,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  getQuranSurah, getQuranSurahWithTranslation, getAyahTafsir, getSurahTajweed,
  ayahBracket, BISMILLAH, NO_BISMILLAH,
  type QuranAyah,
} from '@/quranApi'
import {
  parseTajweed, normaliseRasm, TAJWEED_STYLES, type TajweedSegment,
} from '@/tajweed'
import { SURAH_NAMES } from '@/api'
import { useQuranStore } from '@/store/quran'
import {
  useAyatTiming, useSurahTimings,
} from '@/hooks/useAyatTiming'
import { useAyahRepeat } from '@/store/ayahRepeat'
import { usePlayer } from '@/contexts/PlayerContext'
import { useSettings } from '@/store/settings'
import { useAyahPlayback } from '@/hooks/useAyahPlayback'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { useGoBack } from '@/hooks/useGoBack'
import { useKeepAwakeWhile, useNightShift, useReaderBrightness } from '@/hooks/useReadingComfort'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Screen, EmptyState } from '@/components/ui'
import { PageFrame, SurahPlate } from '@/components/MushafOrnaments'
import { AyahShareCard, type ShareAyah } from '@/components/AyahShareCard'
import { AyahTooltip, type AyahAction, type TooltipAnchor } from '@/components/AyahTooltip'
import { AyahFooter, type FooterContent } from '@/components/AyahFooter'
import { ListenPicker } from '@/components/ListenPicker'
import {
  ListenSourceSheet, HUSARY, type ListenSource,
} from '@/components/ListenSourceSheet'
import { ReaderMenu } from '@/components/ReaderMenu'
import { TajweedLegend } from '@/components/TajweedLegend'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, type Theme } from '@/theme/tokens'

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

/**
 * The round marks of the Uthmani rasm, dropped for display only.
 *
 *   U+06DE  rub el hizb       — a navigation ornament, not part of the words
 *   U+06DF  small high rounded zero — marks a letter written but not voiced
 *   U+06E0  small high rectangular zero — same, for a letter voiced when paused
 *   U+06EC  rounded high stop with filled centre — a recitation stop
 *
 * They read as heavy dark circles on screen. The stored text keeps them, so
 * sharing, search and the audio timing still see the full rasm; only what is
 * painted on the page is thinned.
 */
const ROUND_MARKS = /[\u06DE\u06DF\u06E0\u06EC]/gu

function forDisplay(text: string): string {
  return text.replace(ROUND_MARKS, '')
}

/** The API counts hizb quarters (1-240); a hizb is four of them. */
function hizbOf(hizbQuarter: number) {
  return Math.floor((hizbQuarter - 1) / 4) + 1
}

/** Which quarter of its hizb a quarter is: 1 opens the hizb, then 2, 3, 4. */
function rubOf(hizbQuarter: number) {
  return ((hizbQuarter - 1) % 4) + 1
}

/**
 * Does a quarter — and so possibly a hizb or a juz — begin at this ayah?
 *
 * Every hizb opens on a quarter and every juz opens on a hizb, so the one
 * test covers all three divisions; which of them it is, is what the bar
 * above the page says in words.
 *
 * The opening ayah of a surah is never marked: what runs into it belongs to
 * the surah before, which is not loaded, so there is nothing to compare.
 */
function startsQuarter(ayah: QuranAyah, prev: QuranAyah | undefined): boolean {
  return prev != null && ayah.hizbQuarter !== prev.hizbQuarter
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
 * Justified text is what makes a page read like a real mushaf, but Android
 * only supports it from API 26. Older devices fall back to right alignment.
 *
 * The web was falling back with them, which is why the page read ragged
 * there and flush on a phone — browsers have justified text for as long as
 * they have had CSS, so they are named here alongside iOS.
 */
const PAGE_ALIGN: TextStyle['textAlign'] =
  Platform.OS === 'ios' ||
  Platform.OS === 'web' ||
  (Platform.OS === 'android' && Number(Platform.Version) >= 26)
    ? 'justify'
    : 'right'

// ─────────────────────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────────────────────

/** The bookmark flag that sits at the end of a flagged verse. */
function AyahFlag({ size, color, dimmed }: { size: number; color: string; dimmed: boolean }) {
  return (
    <Text style={{ opacity: dimmed ? 0.45 : 1 }}>
      <Icon name="bookmarkFilled" size={size} color={color} />
      {' '}
    </Text>
  )
}

interface MushafVerseProps {
  ayah: QuranAyah
  /** The coloured runs, or null to print the verse plain. */
  segments: TajweedSegment[] | null
  hidden: boolean
  selected: boolean
  active: boolean
  marked: boolean
  fontSize: number
  isDark: boolean
  colors: Theme['colors']
  typography: Theme['typography']
  onPress: (ayah: QuranAyah, e?: GestureResponderEvent) => void
  onReveal: (ayahNum: number) => void
}

/**
 * One verse of the flowing mushaf page.
 *
 * Lifted out of the page builder and memoised, because the page is built as
 * one array and the slightest thing used to rebuild all of it: tapping a
 * verse, flagging a verse, or the recitation crossing into the next one.
 * Al-Baqarah with the tajweed colours on is some five and a half thousand
 * text nodes, so in the longest surah — the one where it matters most — every
 * one of those actions had a visible pause behind it.
 *
 * The array is still rebuilt, but it is now two hundred and eighty-six cheap
 * elements rather than the text itself; React compares each against the last
 * and re-renders only the verse that actually changed. Every prop is either a
 * primitive or something held steady upstream, which is what makes the
 * comparison tell the truth.
 */
const MushafVerse = React.memo(function MushafVerse({
  ayah, segments, hidden, selected, active, marked,
  fontSize, isDark, colors, typography, onPress, onReveal,
}: MushafVerseProps) {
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
          ? {
              color: 'transparent',
              backgroundColor: alpha(colors.quranText, 0.09),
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
              : undefined,
      ]}
    >
      {/* Colour is dropped while the verse is blanked for memorisation: an
          ink of its own would beat the transparent parent and give the text
          away. */}
      {segments?.map((seg, i) =>
        seg.rule
          ? (
            <Text
              key={i}
              style={{
                // applyUIFont puts the UI face on every Text node, so a run
                // that only sets a colour loses the mushaf face and is set in
                // letters of a different size. The face is named again here,
                // as it is on the verse above and the marker below.
                fontFamily: typography.arabicQuran,
                color: isDark
                  ? TAJWEED_STYLES[seg.rule].dark
                  : TAJWEED_STYLES[seg.rule].light,
              }}
            >
              {seg.text}
            </Text>
          )
          : seg.text
      ) ?? forDisplay(ayah.text)}
      <Text
        style={{
          color: marked || selected ? colors.primary : colors.quranOrnament,
          opacity: hidden ? 0.45 : 1,
          fontSize: fontSize * 0.68,
          // The ornate brackets live in the UI face, not the mushaf one —
          // see the note on ayahBracket.
          fontFamily: typography.arabicUI,
        }}
      >
        {' '}{ayahBracket(ayah.numberInSurah)}{' '}
      </Text>
      {marked ? (
        <AyahFlag size={fontSize * 0.5} color={colors.primary} dimmed={hidden} />
      ) : null}
    </Text>
  )
})

export default function QuranReaderScreen() {
  const { surahId, ayah: askedAyah } = useLocalSearchParams<{
    surahId: string
    /** A verse to open on, from a bookmark or from where reading stopped. */
    ayah?: string
  }>()
  const insets = useSafeAreaInsets()
  const { height: screenH } = useWindowDimensions()
  const router = useRouter()
  // Opened from a link or a notification there is no step back, and the
  // list of surahs is where the reader would have come from.
  const goBack = useGoBack('/(tabs)/surahs')
  const theme = useTokens()
  const { colors, radius, shadows, typography, isDark } = theme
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
  const bodyY = useRef(0)
  const bodyH = useRef(0)

  const {
    fontSize, setFontSize, showTranslation, setShowTranslation,
    bookmarks, isBookmarked, addBookmark, removeBookmark, setLastRead,
    keepAwake, memorizeMode, setMemorizeMode, markPageRead, readerBrightness,
    repeatAyahCount, setRepeatAyahCount,
    tajweed, setTajweed,
    autoScroll, setAutoScroll, autoScrollSpeed, setAutoScrollSpeed,
  } = useQuranStore()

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
  /** Focus mode strips the chrome so only the page is left. */
  const [focusMode, setFocusMode] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  /** True only while two fingers are on the page. */
  const [zooming, setZooming] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  /** The sheet asking which recitation to play the surah in. */
  const [listenSourceOpen, setListenSourceOpen] = useState(false)
  /** The marked-up verses of this surah, by ayah number. Empty until asked
   *  for, which is only when tajweed colouring is switched on. */
  const [tajweedText, setTajweedText] = useState<Record<number, string>>({})
  /** The ayah queued for the share card, if the sheet asked for one. */
  const [shareAyah, setShareAyah] = useState<ShareAyah | null>(null)
  /** Ayat uncovered in memorisation mode, by number in surah. */
  const [revealed, setRevealed] = useState<Set<number>>(new Set())

  /**
   * Which ayah is on repeat. Kept in a store rather than here, because the
   * player at the root is what carries the repeat out and it keeps running
   * after this screen is closed.
   */
  const { loop: ayahLoop, setLoop: setAyahLoop } = useAyahRepeat()
  const { defaultReciterId, defaultMoshafId } = useSettings()
  const { playFromAyah, playWith, playState } =
    useAyahPlayback(id, defaultReciterId, defaultMoshafId)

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
    ayahLoop?.scope === 'teach' && !playing
      ? ayahLoop.ayahNum
      : (recitedAyah ?? jumpedAyah)

  // The loop itself runs in GlobalPlayer, where it outlives this screen.

  /**
   * Playing one ayah rests on the reciter publishing where each ayah falls in
   * the file. Not all of them do, and without that the track just runs on into
   * the next verse — which is the one thing the listen sheet promises it will
   * not do. Rather than let it run quietly, the wait is given a limit and the
   * reader is told whose voice cannot do it.
   */
  const { timings: surahTimings } = useSurahTimings(id)
  useEffect(() => {
    if (!ayahLoop || surahTimings.length > 0) return
    const timer = setTimeout(() => {
      setAyahLoop(null)
      Alert.alert(
        'هذا القارئ لا يوفّر توقيت الآيات',
        'لا يمكن الاقتصار على آية واحدة بصوته، والتلاوة ستكمل السورة. '
          + 'اختر قارئًا آخر من الإعدادات إن أردت تكرار آية بعينها.',
      )
    }, 8000)
    return () => clearTimeout(timer)
  }, [ayahLoop, surahTimings.length])

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    const request = showTranslation
      ? getQuranSurahWithTranslation(id).then(({ original, translation }) => {
          setAyahs(original.ayahs)
          setTranslations(translation.ayahs)
        })
      : getQuranSurah(id).then((surah) => {
          setAyahs(surah.ayahs)
          setTranslations([])
        })

    request
      .catch(() => setError('تعذّر تحميل السورة. تأكد من الاتصال بالإنترنت.'))
      .finally(() => setLoading(false))
  }, [id, showTranslation])

  useEffect(load, [load])

  /**
   * The tajweed text is a second edition of the same surah, fetched only once
   * the reader asks for colour and kept on its own so a failure here costs the
   * colouring and not the surah. The page falls back to plain Uthmani.
   */
  useEffect(() => {
    if (!tajweed) return
    let live = true
    getSurahTajweed(id)
      .then((byAyah) => { if (live) setTajweedText(byAyah) })
      .catch(() => { if (live) setTajweedText({}) })
    return () => { live = false }
  }, [id, tajweed])

  // Verses of the surah just left would otherwise colour the next one.
  useEffect(() => { setTajweedText({}) }, [id])

  /**
   * Parsed once per surah rather than once per render: following the reciter
   * re-renders the whole page every few seconds, and Al-Baqarah alone is some
   * five thousand coloured runs.
   */
  const tajweedSegments = useMemo(() => {
    if (!tajweed) return null
    const out: Record<number, TajweedSegment[]> = {}
    for (const key of Object.keys(tajweedText)) {
      const num = Number(key)
      out[num] = parseTajweed(tajweedText[num])
        // The spelling is settled first, then the round marks come off it,
        // so colouring a verse leaves it looking exactly as it did plain.
        .map((seg) => ({ ...seg, text: forDisplay(normaliseRasm(seg.text, seg.rule)) }))
        .filter((seg) => seg.text.length > 0)
    }
    return out
  }, [tajweed, tajweedText])


  useEffect(() => { setRevealed(new Set()) }, [id, memorizeMode])

  /**
   * Where each ayah starts within the flowing text, as a 0–1 fraction.
   * Text wraps roughly in proportion to its length, so cumulative character
   * counts track an ayah's vertical position closely enough to tell which
   * one the reader is looking at.
   */
  const ayahFractions = useMemo(() => {
    const lengths = ayahs.map((a) => a.text.length + 5) // + the ayah marker
    const total = lengths.reduce((sum, n) => sum + n, 0) || 1
    let acc = 0
    return lengths.map((len) => {
      const start = acc / total
      acc += len
      return start
    })
  }, [ayahs])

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

    if (mushafMode && bodyH.current <= 0) return // not measured yet

    jumpDone.current = true
    setJumpedAyah(wanted)

    if (mushafMode) {
      const top = pageY.current + innerY.current + bodyY.current
      const y = Math.max(0, top + ayahFractions[index] * bodyH.current - 80)
      scrollY.current = y
      scrollRef.current?.scrollTo({ y, animated: true })
    } else {
      try {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.2 })
      } catch {
        // A row that has not been measured yet; the list settles on its own.
      }
    }

    // Long enough to find the verse, short enough not to look like playback.
    const id = setTimeout(() => setJumpedAyah(null), 4000)
    return () => clearTimeout(id)
  }, [askedAyah, bookmarks, id, ayahs, ayahFractions, mushafMode, loading, error, bodyMeasured])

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
    if (isBookmarked(id, selectedAyah.numberInSurah)) {
      removeBookmark(id, selectedAyah.numberInSurah)
    } else {
      addBookmark({
        surahId: id,
        ayahNum: selectedAyah.numberInSurah,
        surahName,
        ayahText: selectedAyah.text.slice(0, 60),
        // The page travels with the flag, so the khatmah can tell from it
        // how far through the mushaf the reader has reached.
        page: selectedAyah.page,
        savedAt: Date.now(),
      })

      // Marking a verse is the reader saying "this is where I stopped", so
      // it settles the position outright rather than leaving it to whatever
      // the page happens to be scrolled to.
      setLastRead({
        surahId: id,
        ayahNum: selectedAyah.numberInSurah,
        surahName,
        savedAt: Date.now(),
      })
    }
    closeTooltip()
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
    void playAyah(ayah, 1)
  }

  /**
   * Plays the whole surah in the chosen voice, either straight through or
   * stopping at the end of every verse.
   *
   * Both are the same recitation; what separates them is whether anything
   * is waiting at the end of each verse. The teaching one is set before
   * playback starts so the very first verse is already covered.
   */
  const handleListenSource = async (source: ListenSource) => {
    setListenSourceOpen(false)

    const teaching = source === 'muallim'
    setAyahLoop(
      teaching
        ? { scope: 'teach', times: 1, ayahNum: 1, remaining: 0 }
        : null
    )

    // The teaching mode is read by Al-Husary whatever is set in settings;
    // the measured recitation is the point of it.
    const outcome = teaching
      ? await playWith(1, HUSARY.reciterId, HUSARY.moshafId)
      : await playFromAyah(1)

    if (outcome === 'no-reciter') {
      Alert.alert(
        'لم تختر قارئًا بعد',
        'افتح قائمة الاستماع واضغط «تغيير القارئ» لاختيار الصوت الذي تريده.',
      )
    } else if (outcome === 'failed') {
      Alert.alert(
        'تعذّر التشغيل',
        'تأكد من الاتصال بالإنترنت ثم أعد المحاولة.',
      )
    }

    if (outcome !== 'ok') setAyahLoop(null)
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
    const outcome = await playFromAyah(ayah.numberInSurah)
    if (outcome === 'ok') {
      setAyahLoop({
        scope: 'one',
        times,
        ayahNum: ayah.numberInSurah,
        remaining: Math.max(0, times - 1),
      })
      return
    }
    setAyahLoop(null)
    if (outcome === 'no-reciter') {
      Alert.alert(
        'لم تختر قارئًا بعد',
        'افتح الإعدادات واختر القارئ الذي تريد الاستماع بصوته، ثم عد إلى هنا.',
      )
    } else if (outcome === 'no-timing') {
      Alert.alert(
        'بدأ التشغيل من أول السورة',
        'هذا القارئ لا يوفّر توقيت الآيات، فلا يمكن القفز إلى آية بعينها.',
      )
    } else if (outcome === 'failed') {
      Alert.alert('تعذّر التشغيل', 'تأكد من الاتصال بالإنترنت ثم أعد المحاولة.')
    }
  }

  /** Loads the tafsir for this ayah and keeps the sheet open to show it. */
  const handleShowTafsir = async () => {
    if (!selectedAyah) return
    const ayahNum = selectedAyah.numberInSurah
    closeTooltip()
    setFooter({
      title: 'تفسير الآية ' + toArabicNum(ayahNum),
      subtitle: surahName + ' · الميسّر',
      body: '',
      loading: true,
    })
    try {
      const text = await getAyahTafsir(id, ayahNum)
      setFooter((f) =>
        f ? { ...f, loading: false, body: text || 'لا يتوفّر تفسير لهذه الآية.' } : f
      )
    } catch {
      setFooter((f) =>
        f ? { ...f, loading: false, body: 'تعذّر تحميل التفسير. تأكد من الاتصال بالإنترنت.' } : f
      )
    }
  }

  const handleAyahAction = (action: AyahAction) => {
    switch (action) {
      case 'listen': return handleListenAyah()
      case 'listenRepeat': return handleListenRepeat()
      case 'tafsir': return void handleShowTafsir()
      case 'bookmark': return handleBookmark()
      case 'share': return handleShare()
    }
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
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  // Looser than the shared Arabic multiplier: with no frame or rules, the
  // space between lines is what separates the text instead.
  const lineHeight = fontSize * 2.15

  /**
   * Pinch resizes the page. The gesture reports scale relative to its own
   * start, so the size at gesture start is the base it multiplies.
   */
  const pinchBase = useRef(fontSize)
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onBegin(() => {
          pinchBase.current = fontSize
          setZooming(true)
        })
        .onUpdate((e) => {
          const next = Math.round(pinchBase.current * e.scale)
          const clamped = Math.max(typography.quranMin, Math.min(typography.quranMax, next))
          if (clamped !== fontSize) setFontSize(clamped)
        })
        // Finalize rather than End: a gesture cancelled by lifting one
        // finger never ends, and the readout would be left on screen.
        .onFinalize(() => setZooming(false))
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
              borderColor: colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={s.stepText}>
            <Text style={[s.stepLabel, { color: colors.textSecondary }]}>{label}</Text>
            <Text
              style={[s.stepName, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              numberOfLines={1}
            >
              {name}
            </Text>
          </View>
          <View style={back ? undefined : s.stepArrowFlip}>
            <Icon name="arrow" size={18} color={colors.primary} />
          </View>
        </View>
      </PressableScale>
    )
  }

  const PrevSurah = () =>
    id > 1 ? <SurahStep to={id - 1} label="السورة السابقة" /> : null

  const NextSurah = () =>
    id < 114 ? <SurahStep to={id + 1} label="السورة التالية" /> : null

  /**
   * The coloured runs of one verse, or null when the page should print it
   * plain — tajweed off, text not arrived yet, or the verse blanked for
   * memorisation.
   */
  /** Uncovers a verse hidden for memorisation. Stable, so the page holds. */
  const revealAyah = useCallback((ayahNum: number) => {
    setRevealed((prev) => new Set(prev).add(ayahNum))
  }, [])

  const segmentsFor = (ayahNum: number, hidden: boolean) =>
    hidden ? null : tajweedSegments?.[ayahNum] ?? null

  /**
   * The page itself, built once per change rather than once per render.
   *
   * While a recitation plays, the player reports its position several times
   * a second and every screen watching it re-renders. Al-Baqarah with the
   * tajweed colours on is some five and a half thousand text nodes, and
   * rebuilding that at the tick rate is what made the page feel heavy on a
   * phone. None of those nodes depend on the clock — only on which ayah is
   * current, which changes once a verse — so the tick now finds the same
   * elements already built and does nothing with them.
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

  const pageAyahs = useMemo(
    () =>
      ayahs.map((ayah, index) => {
        const quarter = startsQuarter(ayah, ayahs[index - 1])
        const active = activeAyahNum === ayah.numberInSurah
        const marked = markedAyah === ayah.numberInSurah
        const hidden = memorizeMode && !revealed.has(ayah.numberInSurah)
        /*
         * Which verse the reader is attending to.
         *
         * Not tied to the little action bar being open: choosing "تفسير" or
         * "استمع" from it closes the bar, and the verse the explanation is
         * about used to go unmarked the moment it became the one thing on
         * screen worth marking. It stays lit now until the explanation is
         * dismissed, or another verse is tapped.
         */
        const selected = selectedAyah?.numberInSurah === ayah.numberInSurah
        const verse = (
          <MushafVerse
            key={ayah.numberInSurah}
            ayah={ayah}
            segments={segmentsFor(ayah.numberInSurah, hidden)}
            hidden={hidden}
            selected={selected}
            active={active}
            marked={marked}
            fontSize={fontSize}
            isDark={isDark}
            colors={colors}
            typography={typography}
            onPress={openAyahMenu}
            onReveal={revealAyah}
          />
        )

        if (!quarter) return verse

        /*
         * The rosette is in the stored text already, but the page strips it
         * with the other round marks: the mushaf face leaves it at a full
         * letter width, where it lands as a dark blob beside the words
         * rather than an ornament between them. Set in the UI face at a
         * fraction of the body size it reads the way a printed mushaf does.
         */
        return (
          <React.Fragment key={ayah.numberInSurah}>
            <Text
              style={{
                fontFamily: typography.arabicUI,
                fontSize: fontSize * 0.6,
                color: colors.quranOrnament,
              }}
            >
              {' ۞ '}
            </Text>
            {verse}
          </React.Fragment>
        )
      })
    ,
    [
      ayahs, activeAyahNum, memorizeMode, revealed, selectedAyah,
      tajweedSegments, isDark, fontSize, markedAyah, id, colors, typography,
      openAyahMenu,
    ]
  )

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
    <Screen pattern="arabesque" safeTop={false}>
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

          {/* Listening to the whole surah belongs to the surah, so it sits
              with its name rather than inside the options sheet. */}
          <HeaderBtn onPress={() => setListenSourceOpen(true)}>
            <Icon
              name={playState === 'loading' ? 'clock' : 'headphones'}
              size={18}
              color={colors.textPrimary}
            />
          </HeaderBtn>

          <View style={s.surahInfo}>
            <Text
              style={[
                s.surahNameHeader,
                { color: colors.textPrimary, fontSize: typography.subtitle },
              ]}
              numberOfLines={1}
            >
              {surahName}
            </Text>
            <Text style={[s.surahSub, { color: colors.textSecondary }]}>
              {ayahs.length ? toArabicNum(ayahs.length) + ' آية' : 'سورة ' + toArabicNum(id)}
            </Text>
          </View>

          <View style={s.headerActions}>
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
        <MushafBar surahName={surahName} ayah={markerAyah} theme={theme} />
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
        <EmptyState
          icon="wifi"
          tone="error"
          title="تعذّر تحميل السورة"
          hint={error}
          actionLabel="إعادة المحاولة"
          onAction={load}
        />
      ) : null}

      {/* Mushaf page — every ayah flows into the next, right to left. */}
      {!loading && !error && mushafMode ? (
        <GestureDetector gesture={pinch}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[s.pageScroll, { paddingBottom: insets.bottom + 150 }]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={120}
          onScroll={(e) => {
            // ayahFractions maps an ayah to where it starts in the text block,
            // so reading the scroll offset against it inverts that mapping.
            const y = e.nativeEvent.contentOffset.y
            scrollY.current = y
            if (bodyH.current <= 0) return
            const top = pageY.current + innerY.current + bodyY.current
            const frac = (y - top) / bodyH.current
            if (frac < 0) { setVisibleIdx(0); return }
            let lo = 0
            for (let i = 0; i < ayahFractions.length; i++) {
              if (ayahFractions[i] <= frac) lo = i
              else break
            }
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

              <View style={s.pageBody}>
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
                  <Text
                    style={[
                      s.pageText,
                      {
                        color: colors.quranText,
                        fontSize,
                        lineHeight,
                        fontFamily: typography.arabicQuran,
                      },
                    ]}
                  >
                    {pageAyahs}
                  </Text>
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
              {toArabicNum(fontSize)}
            </Text>
            <Text style={[s.zoomPercent, { color: colors.textSecondary }]}>
              {toArabicNum(Math.round((fontSize / 24) * 100))}٪
            </Text>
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
          contentContainerStyle={[s.listContent, { paddingBottom: insets.bottom + 150 }]}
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
            listening={playState === 'loading'}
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
        memorizeMode={memorizeMode}
        onMemorizeMode={setMemorizeMode}
        tajweed={tajweed}
        onTajweed={setTajweed}
        onTajweedLegend={() => { setMenuOpen(false); setLegendOpen(true) }}
        onFocusMode={() => setFocusMode(true)}
        autoScroll={autoScroll}
        onAutoScroll={setAutoScroll}
        autoScrollSpeed={autoScrollSpeed}
        onAutoScrollSpeed={setAutoScrollSpeed}
        onTest={() => {
          setMenuOpen(false)
          // The surah travels with it, so the test only offers the
          // divisions this surah actually falls in.
          router.push(`/quran/test?surah=${id}` as never)
        }}
      />

      <TajweedLegend visible={legendOpen} onClose={() => setLegendOpen(false)} />

      <ListenSourceSheet
        visible={listenSourceOpen}
        surahId={id}
        surahName={surahName}
        onPick={(source) => void handleListenSource(source)}
        onClose={() => setListenSourceOpen(false)}
      />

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

      {/* Whatever an action produced, docked below the page. */}
      {footer ? (
        <AyahFooter
          content={footer}
          onClose={() => { setFooter(null); setSelectedAyah(null) }}
        />
      ) : null}
    </Screen>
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
  surahName, ayah, theme,
}: {
  surahName: string
  ayah?: QuranAyah
  theme: Theme
}) {
  const { colors, radius } = theme
  return (
    <View
      style={[
        s.mushafBar,
        { borderBottomColor: colors.quranPaperBorder, backgroundColor: colors.quranPaper },
      ]}
    >
      <Text
        style={[s.mushafBarSurah, { color: colors.quranOrnament }]}
        numberOfLines={1}
      >
        {'سُورَةُ '}{surahName}
      </Text>

      {/* Position markers travel together on the left, the page number set in
          its own cartouche so the eye finds it without reading the line. */}
      <View style={s.mushafBarLeft}>
        <Text
          style={[s.mushafBarPlace, { color: colors.quranOrnament }]}
          numberOfLines={1}
        >
          {ayah
            ? 'الجزء ' + toArabicNum(ayah.juz)
              + ' · الحزب ' + toArabicNum(hizbOf(ayah.hizbQuarter))
              + ' · الربع ' + toArabicNum(rubOf(ayah.hizbQuarter))
            : ''}
        </Text>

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

/** The surah title that opens a mushaf page — type only, no frame. */
function SurahBand({ name, count, theme }: { name: string; count: number; theme: Theme }) {
  const { colors, typography } = theme
  return (
    <View style={s.band}>
      <Text
        style={[s.bandTitle, { color: colors.secondary, fontSize: typography.title }]}
        numberOfLines={1}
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
  theme: Theme
  onPress: (ayah: QuranAyah, e?: GestureResponderEvent) => void
}

/** One ayah with its tafsir underneath — used only in tafsir view. */
const AyahRow = React.memo(function AyahRow({
  ayah, translation, fontSize, isBookmarked, isActive, isSelected, theme, onPress,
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
              <Icon name="bookmarkFilled" size={fontSize * 0.5} color={colors.primary} />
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
  mushafBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mushafBarPlace: { fontSize: 11, fontWeight: '600', opacity: 0.85 },
  pageBadge: {
    minWidth: 23,
    paddingHorizontal: 5,
    paddingVertical: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pageBadgeNum: { fontSize: 12, fontWeight: '700' },
  pageText: {
    textAlign: PAGE_ALIGN,
    writingDirection: 'rtl',
  },
  pageHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 16,
    lineHeight: 17,
  },

  // ── Focus mode ────────────────────────────────────────────────────────────
  focusExitWrap: { position: 'absolute', left: 14 },
  focusExit: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },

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
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepText: { flex: 1 },
  stepLabel: { fontSize: 11, fontWeight: '600' },
  stepName: { fontWeight: '800', marginTop: 2 },
  stepArrowFlip: { transform: [{ rotate: '180deg' }] },
  listHeader: { paddingTop: 24 },
  ayahWrap: { paddingVertical: 18, paddingHorizontal: 8 },
  activeRail: { position: 'absolute', top: 18, bottom: 18, right: 0, width: 3 },
  ayahText: { textAlign: 'right', writingDirection: 'rtl' },
  translationText: { textAlign: 'right', marginTop: 14 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13 },

})
