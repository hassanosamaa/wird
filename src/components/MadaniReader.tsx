import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Pressable, StyleSheet, Text, View, type GestureResponderEvent,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SURAH_NAMES } from '@/api'
import { getQuranSurah } from '@/quranApi'
import { showAlert } from '@/components/AppAlert'
import { AyahFooter } from '@/components/AyahFooter'
import { AyahListenCard } from '@/components/AyahListenCard'
import { AyahShareCard, type ShareAyah } from '@/components/AyahShareCard'
import { AyahTooltip, type AyahAction, type TooltipAnchor } from '@/components/AyahTooltip'
import { Icon, type IconName } from '@/components/Icons'
import { ListenPicker } from '@/components/ListenPicker'
import { MadaniMenu } from '@/components/MadaniMenu'
import { MadaniPage } from '@/components/MadaniPage'
import { PressableScale } from '@/components/PressableScale'
import { openSave } from '@/components/SaveSheet'
import { SurahListenSheet } from '@/components/SurahListenSheet'
import { TajweedLegend } from '@/components/TajweedLegend'
import { Screen } from '@/components/ui'
import { usePlayer } from '@/contexts/PlayerContext'
import { hifzOfSurah } from '@/hifz'
import { useAyahVoice } from '@/hooks/useAyahVoice'
import { useAyatTiming } from '@/hooks/useAyatTiming'
import { useGoBack } from '@/hooks/useGoBack'
import { useKeepAwakeWhile, useNightShift, useReaderBrightness } from '@/hooks/useReadingComfort'
import { useTafsirPanel } from '@/hooks/useTafsirPanel'
import {
  ayahKey, ayatOn, MADANI_PAGES, madaniPageOf, madaniStart, type MadaniPrint,
} from '@/madani'
import { ayahsIn } from '@/services/ayahAudio'
import { warmMadaniPage } from '@/services/madaniFonts'
import { useDaily } from '@/store/daily'
import { useFocus } from '@/store/focus'
import { useMemorize } from '@/store/memorize'
import { pagesToday, useQuranStore } from '@/store/quran'
import { MADANI_TAJWEED } from '@/tajweed'
import { useTokens } from '@/theme/ThemeProvider'
import { pageOf, type AyahPos } from '@/wird'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Amber over the page at night, as in the flowing mushaf. */
const NIGHT_TINT = '#FFC88A'
const TURN_MS = 240
/** Clear of the listening card, and of the app's own player bar. */
const CARD_ROOM = 270
const PLAYER_ROOM = 84
/** The letters, from the size the print's lines take to twice it. */
const MAX_SCALE = 2

/** The plain text that ships with the app, for when the Uthmani one is out of reach. */
function plainSurah(surah: number): string[] {
  return (require('../../assets/quran-simple.json') as string[][])[surah - 1] ?? []
}

/** A surah's verses for the share card and the favourites. */
async function versesOf(surah: number): Promise<{ n: number; text: string }[]> {
  try {
    return (await getQuranSurah(surah)).ayahs.map((a) => ({ n: a.numberInSurah, text: a.text }))
  } catch {
    return plainSurah(surah).map((text, i) => ({ n: i + 1, text }))
  }
}

/**
 * The Madani mushaf, a page at a time: the finger drags the page to the right
 * and the next one follows from the left, as the printed book turns.
 */
export function MadaniReader() {
  const { surahId, ayah: askedAyah } = useLocalSearchParams<{ surahId: string; ayah?: string }>()
  const router = useRouter()
  const goBack = useGoBack('/(tabs)/surahs')
  const insets = useSafeAreaInsets()
  const { colors, radius, shadows, typography } = useTokens()

  const bookmarks = useQuranStore((st) => st.bookmarks)
  const khatmah = useQuranStore((st) => st.khatmah)
  const keepAwake = useQuranStore((st) => st.keepAwake)
  const readerBrightness = useQuranStore((st) => st.readerBrightness)
  const repeatAyahCount = useQuranStore((st) => st.repeatAyahCount)
  const repeatSurahCount = useQuranStore((st) => st.repeatSurahCount)
  const {
    setMemorizeMode, setTajweed, setMadaniScale, markHere, removeBookmark, noteWirdMark, setLastRead, markPageRead,
    setRepeatAyahCount, setRepeatSurahCount,
  } = useQuranStore.getState()
  const memorizeMode = useQuranStore((st) => st.memorizeMode)
  const tajweed = useQuranStore((st) => st.tajweed)
  // A hidden verse is written in the colour of the block over it, which a
  // coloured letter does not take: memorizing is done on the plain print.
  const print: MadaniPrint = tajweed && !memorizeMode ? 'tajweed' : 'plain'
  const mem = useMemorize()

  useKeepAwakeWhile(keepAwake)
  useReaderBrightness(readerBrightness)
  const warmth = useNightShift()

  // ── Where the reader is ───────────────────────────────────────────────────

  /** The ayah a link asks for; else the surah's own mark; else its beginning. */
  const wanted = (): AyahPos => {
    const surah = Math.max(1, Math.min(114, Math.round(Number(surahId)) || 1))
    const asked = Math.round(Number(askedAyah))
    const n = asked >= 1 ? asked : bookmarks.find((b) => b.surahId === surah)?.ayahNum ?? 1
    return [surah, Math.min(n, ayahsIn(surah))]
  }
  const [at, setAt] = useState<AyahPos>(wanted)
  const page = madaniPageOf(at, print)
  const turn = useSharedValue(page)
  // The other print may have this verse on the page beside it.
  useEffect(() => {
    turn.value = madaniPageOf(at, print)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [print])

  /** To a page, or to an ayah on it. `slide`: turned, rather than jumped to. */
  const goTo = useCallback((pos: AyahPos, slide = false) => {
    const next = madaniPageOf(pos, print)
    setAt(pos)
    turn.value = slide ? withTiming(next, { duration: TURN_MS }) : next
  }, [turn, print])
  const settle = useCallback((next: number) => {
    setAt((cur) => (madaniPageOf(cur, print) === next ? cur : madaniStart(next, print)))
    setAnchor(null)
    setSelected(null)
  }, [print])

  /** The ayah arrived at, lit for a few seconds so the eye finds it. */
  const [jumped, setJumped] = useState<AyahPos | null>(null)
  useEffect(() => {
    const pos = wanted()
    goTo(pos)
    if (pos[1] === 1) return
    setJumped(pos)
    const timer = setTimeout(() => setJumped(null), 4000)
    return () => clearTimeout(timer)
    // Only a new link moves the page; a mark put down here does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahId, askedAyah])

  // Remembered, and counted as read, once the page has been stayed on.
  const [surah, ayah] = at
  useEffect(() => {
    const timer = setTimeout(() => {
      setLastRead({ surahId: surah, ayahNum: ayah, surahName: SURAH_NAMES[surah], savedAt: Date.now() })
      markPageRead(page)
    }, 1200)
    void warmMadaniPage(page + 2, print)
    return () => clearTimeout(timer)
  }, [surah, ayah, page, print, setLastRead, markPageRead])

  // ── Listening ─────────────────────────────────────────────────────────────

  const voice = useAyahVoice(() =>
    showAlert(
      'تعذّر تشغيل الآية',
      'تأكد من الاتصال بالإنترنت، أو حمّل صوت القارئ للمصحف كله من الإعدادات.',
    ))

  // ── Turning the page ──────────────────────────────────────────────────────

  const [box, setBox] = useState({ w: 0, h: 0 })
  const from = useSharedValue(page)
  const pan = useMemo(() => Gesture.Pan()
    .maxPointers(1)
    .activeOffsetX([-14, 14])
    .failOffsetY([-24, 24])
    .onStart(() => { from.value = Math.round(turn.value) })
    .onUpdate((e) => {
      if (box.w <= 0) return
      const moved = Math.max(-1, Math.min(1, e.translationX / box.w))
      turn.value = Math.max(0.85, Math.min(MADANI_PAGES + 0.15, from.value + moved))
    })
    .onEnd((e, ok) => {
      // A second finger ends the turn: it is a pinch, and the page goes back.
      if (!ok) return
      const far = Math.abs(e.translationX) > box.w * 0.25
      const flung = Math.abs(e.velocityX) > 450 && e.velocityX * e.translationX > 0
      const dir = far || flung ? Math.sign(e.translationX) : 0
      const next = Math.max(1, Math.min(MADANI_PAGES, from.value + dir))
      turn.value = withTiming(next, { duration: TURN_MS })
      runOnJS(settle)(next)
    })
    .onFinalize((_e, ok) => {
      if (!ok && turn.value !== Math.round(turn.value)) {
        turn.value = withTiming(from.value, { duration: TURN_MS })
      }
    }), [box.w, from, turn, settle])

  // ── Larger letters ────────────────────────────────────────────────────────

  const scale = useQuranStore((st) => st.madaniScale)
  /** The size the fingers are at, said on the page; it is set once they lift. */
  const [pinched, setPinched] = useState<number | null>(null)
  const aimed = useSharedValue(scale)
  const pinch = useMemo(() => Gesture.Pinch()
    .onStart(() => { aimed.value = scale; runOnJS(setPinched)(scale) })
    .onUpdate((e) => {
      const next = Math.max(1, Math.min(MAX_SCALE, Math.round(scale * e.scale * 10) / 10))
      if (next === aimed.value) return
      aimed.value = next
      runOnJS(setPinched)(next)
    })
    .onFinalize((_e, ok) => {
      if (ok && aimed.value !== scale) runOnJS(setMadaniScale)(aimed.value)
      runOnJS(setPinched)(null)
    }), [scale, aimed, setMadaniScale])
  const touch = useMemo(() => Gesture.Simultaneous(pinch, pan), [pinch, pan])

  // ── Memorizing ────────────────────────────────────────────────────────────

  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  useEffect(() => { setRevealed(new Set()) }, [memorizeMode])
  const reveal = useCallback(([sn, n]: AyahPos) => {
    setRevealed((prev) => new Set(prev).add(ayahKey(sn, n)))
  }, [])
  const here = useMemo(() => ayatOn(page, print), [page, print])
  const covered = here.filter(([sn, n]) => !revealed.has(ayahKey(sn, n)))
  const coverPage = () => setRevealed((prev) => {
    const next = new Set(prev)
    for (const [sn, n] of here) next.delete(ayahKey(sn, n))
    return next
  })

  // ── What is being heard ───────────────────────────────────────────────────

  const { current: track } = usePlayer()
  const recited = useAyatTiming(surah)
  const heardS = voice.playing?.surah ?? (recited != null ? surah : jumped?.[0]) ?? 0
  const heardA = voice.playing?.ayah ?? recited ?? jumped?.[1] ?? 0
  const active = useMemo<AyahPos | null>(() => (heardS ? [heardS, heardA] : null), [heardS, heardA])

  // The page turns with the recitation — unless the reader has turned away
  // from it, in which case they are left where they are.
  const voicePage = voice.playing ? madaniPageOf([voice.playing.surah, voice.playing.ayah], print) : null
  const lastVoicePage = useRef<number | null>(null)
  useEffect(() => {
    const was = lastVoicePage.current
    lastVoicePage.current = voicePage
    if (voicePage == null || !voice.playing || voicePage === page) return
    if (was == null || was === page) goTo([voice.playing.surah, voice.playing.ayah], Math.abs(voicePage - page) === 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voicePage])

  const [listenOpen, setListenOpen] = useState(false)
  const [listenFor, setListenFor] = useState<AyahPos | null>(null)

  // ── An ayah, tapped ───────────────────────────────────────────────────────

  const [selected, setSelected] = useState<AyahPos | null>(null)
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null)
  const [shareAyah, setShareAyah] = useState<ShareAyah | null>(null)
  const tafsir = useTafsirPanel()
  const openMenu = useCallback((pos: AyahPos, e: GestureResponderEvent) => {
    setSelected(pos)
    setAnchor({ x: e.nativeEvent.pageX ?? 0, y: e.nativeEvent.pageY ?? 0 })
  }, [])

  const marks = useMemo(
    () => Object.fromEntries(bookmarks.map((b) => [b.surahId, b.ayahNum])) as Record<number, number>,
    [bookmarks])

  const [wirdDone, setWirdDone] = useState(false)
  useEffect(() => {
    if (!wirdDone) return
    const timer = setTimeout(() => setWirdDone(false), 3500)
    return () => clearTimeout(timer)
  }, [wirdDone])

  const mark = ([sn, n]: AyahPos) => {
    if (marks[sn] === n) { removeBookmark(sn, n); return }
    markHere({
      surahId: sn,
      ayahNum: n,
      surahName: SURAH_NAMES[sn],
      ayahText: (plainSurah(sn)[n - 1] ?? '').slice(0, 60),
      page: pageOf([sn, n]),
      savedAt: Date.now(),
    })
    // The mark is also the wird's answer: on or past today's last ayah, done.
    if (noteWirdMark([sn, n]) === 'done') {
      const daily = useDaily.getState()
      if (!((daily.todayProgress()['wird'] ?? 0) > 0)) daily.toggle('wird')
      setWirdDone(true)
    }
  }

  const act = async (action: AyahAction) => {
    if (!selected) return
    const pos = selected
    const [sn, n] = pos
    if (action === 'memorized') {
      mem.setAyahs(sn, n, n, !hifzOfSurah(mem, sn).has(n))
      return
    }
    setAnchor(null)
    switch (action) {
      case 'listen': void voice.play(sn, n, Math.max(1, repeatAyahCount)); return
      case 'listenRepeat': setListenFor(pos); return
      case 'tafsir': void tafsir.show(sn, n); return
      case 'bookmark': mark(pos); return
      case 'favorite':
        openSave({ kind: 'ayah', surah: sn, surahName: SURAH_NAMES[sn], from: n, verses: await versesOf(sn) })
        return
      case 'share': {
        const text = (await versesOf(sn)).find((v) => v.n === n)?.text
        if (text) setShareAyah({ text, numberInSurah: n, surahName: SURAH_NAMES[sn] })
      }
    }
  }

  // ── Nothing but the page ──────────────────────────────────────────────────

  const [menuOpen, setMenuOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const setGlobalFocus = useFocus((st) => st.set)
  useEffect(() => {
    setGlobalFocus(focusMode)
    return () => setGlobalFocus(false)
  }, [focusMode, setGlobalFocus])

  const openStyles = () => {
    // If the other mushaf is picked, it opens on the page being read.
    router.setParams({ surahId: String(surah), ayah: String(ayah) })
    router.push('/settings/mushaf' as never)
  }

  const HeaderBtn = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={[s.btn, { borderRadius: radius.md, backgroundColor: colors.surface, borderColor: colors.borderControl }]}>
        <Icon name={icon} size={18} color={colors.textPrimary} />
      </View>
    </PressableScale>
  )

  const target = Math.max(1, khatmah.dailyPages)
  const read = pagesToday(khatmah)
  const foot = insets.bottom + (track && !focusMode && !voice.session ? PLAYER_ROOM : 0)
  const memoBar = memorizeMode && !focusMode && !voice.session && !tafsir.footer

  return (
    <Screen
      pattern={false}
      safeTop={false}
      backdrop={<View style={[StyleSheet.absoluteFill, { backgroundColor: colors.quranPaper }]} />}
    >
      {focusMode ? <View style={{ height: insets.top }} /> : (
        <View
          style={[s.header, {
            paddingTop: insets.top + 6,
            backgroundColor: colors.surfaceSolid,
            borderBottomColor: colors.border,
          }]}
        >
          <HeaderBtn icon="arrow" label="رجوع" onPress={goBack} />
          <HeaderBtn icon="options" label="خيارات القراءة" onPress={() => setMenuOpen(true)} />
          <View style={s.headText}>
            <Text style={[s.headName, { color: colors.textPrimary, fontSize: typography.subtitle }]}>
              {SURAH_NAMES[surah]}
            </Text>
            <Text style={[s.headSub, { color: colors.textSecondary }]}>
              صفحة {toArabicNum(page)} · {read >= target ? 'تم وردك' : `وردك ${toArabicNum(read)}/${toArabicNum(target)}`}
            </Text>
          </View>
          <HeaderBtn icon="headphones" label="اسمع السورة" onPress={() => setListenOpen(true)} />
          <HeaderBtn icon="mushaf" label="شكل المصحف" onPress={openStyles} />
        </View>
      )}

      <GestureDetector gesture={touch}>
        <View
          style={[s.pager, { marginBottom: memoBar ? 0 : foot }]}
          onLayout={(e) => {
            const { width: w, height: h } = e.nativeEvent.layout
            setBox((b) => (Math.abs(b.w - w) < 1 && Math.abs(b.h - h) < 1 ? b : { w, h }))
          }}
        >
          {box.w > 0 ? [page - 1, page, page + 1]
            .filter((p) => p >= 1 && p <= MADANI_PAGES)
            .map((p) => (
              <Sheet key={`${print}${p}`} page={p} turn={turn} width={box.w}>
                <MadaniPage
                  page={p}
                  print={print}
                  current={p === page}
                  width={box.w}
                  height={box.h}
                  bottomPad={voice.session ? CARD_ROOM : 0}
                  active={active}
                  selected={selected}
                  marks={marks}
                  onPress={openMenu}
                  revealed={memorizeMode ? revealed : null}
                  onReveal={reveal}
                  scale={scale}
                />
              </Sheet>
            )) : null}
          {pinched != null ? (
            <View style={s.sizing} pointerEvents="none">
              <View style={[s.sizePill, { backgroundColor: colors.surfaceSolid, borderColor: colors.borderControl, borderRadius: radius.full }]}>
                <Text style={[s.sizeTxt, { color: colors.textPrimary }]}>حجم الخط {toArabicNum(Math.round(pinched * 100))}٪</Text>
              </View>
            </View>
          ) : null}
        </View>
      </GestureDetector>

      {memoBar ? (
        <View style={[s.memo, { marginBottom: foot, backgroundColor: colors.surfaceSolid, borderTopColor: colors.border }]}>
          <View style={s.memoText}>
            <Text style={[s.memoTitle, { color: colors.textPrimary }]}>وضع الحفظ</Text>
            <Text style={[s.headSub, s.memoSub, { color: colors.textSecondary }]}>
              {covered.length
                ? `كشفت ${toArabicNum(here.length - covered.length)} من ${toArabicNum(here.length)} في الصفحة`
                : 'كشفت الصفحة كلها'}
            </Text>
          </View>
          {covered.length < here.length ? (
            <HeaderBtn icon="repeat" label="غطّي الصفحة تاني" onPress={coverPage} />
          ) : null}
          {covered.length || page < MADANI_PAGES ? (
            <PressableScale
              onPress={() => (covered.length ? reveal(covered[0]) : goTo(madaniStart(page + 1, print), true))}
              haptic="Light"
              scaleTo={0.95}
            >
              <View style={[s.memoBtn, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
                <Text style={[s.memoTitle, { color: colors.textOnPrimary }]}>
                  {covered.length ? 'اكشف الآية الجاية' : 'الصفحة الجاية'}
                </Text>
              </View>
            </PressableScale>
          ) : null}
          <HeaderBtn icon="x" label="اقفل وضع الحفظ" onPress={() => setMemorizeMode(false)} />
        </View>
      ) : null}

      {warmth > 0 ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: NIGHT_TINT, opacity: warmth }]} />
      ) : null}

      {focusMode ? (
        <View style={[s.exit, { top: insets.top + 8 }]}>
          <HeaderBtn icon="x" label="إنهاء التركيز" onPress={() => setFocusMode(false)} />
        </View>
      ) : null}

      {wirdDone ? (
        <View pointerEvents="none" style={[s.toastWrap, { bottom: foot + 40 }]}>
          <View style={[s.toast, { backgroundColor: colors.surfaceSolid, borderColor: colors.borderControl, borderRadius: radius.lg, ...shadows.lg }]}>
            <Icon name="check" size={16} color={colors.secondary} />
            <Text style={[s.toastTxt, { color: colors.textPrimary }]}>
              كده خلّصت وردك النهارده — علّمنا مكانك
            </Text>
          </View>
        </View>
      ) : null}

      {anchor && selected ? (
        <>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => { setAnchor(null); setSelected(null) }}
            accessibilityLabel="إغلاق قائمة الآية"
          />
          <AyahTooltip
            anchor={anchor}
            bookmarked={marks[selected[0]] === selected[1]}
            memorized={hifzOfSurah(mem, selected[0]).has(selected[1])}
            listening={voice.loading}
            onAction={(a) => void act(a)}
          />
        </>
      ) : null}

      <AyahShareCard ayah={shareAyah} visible={shareAyah != null} onClose={() => setShareAyah(null)} />

      <ListenPicker
        visible={listenFor != null}
        ayahNum={listenFor?.[1] ?? 0}
        current={repeatAyahCount}
        onConfirm={(times) => {
          setRepeatAyahCount(times)
          if (listenFor) void voice.play(listenFor[0], listenFor[1], times)
          setListenFor(null)
        }}
        onClose={() => setListenFor(null)}
      />

      <MadaniMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        scale={scale}
        minScale={1}
        maxScale={MAX_SCALE}
        onScale={setMadaniScale}
        memorizeMode={memorizeMode}
        onMemorizeMode={setMemorizeMode}
        tajweed={tajweed}
        onTajweed={setTajweed}
        onTajweedLegend={() => { setMenuOpen(false); setLegendOpen(true) }}
        onTest={() => { setMenuOpen(false); router.push(`/quran/test?surah=${surah}` as never) }}
        onMushafStyle={() => { setMenuOpen(false); openStyles() }}
        onListenSurah={() => { setMenuOpen(false); setListenOpen(true) }}
        onFocusMode={() => { setMenuOpen(false); setFocusMode(true) }}
      />

      <TajweedLegend visible={legendOpen} onClose={() => setLegendOpen(false)} groups={MADANI_TAJWEED} />

      <SurahListenSheet
        visible={listenOpen}
        surahName={SURAH_NAMES[surah]}
        hereAyah={ayah}
        ayahCount={ayahsIn(surah)}
        ayahTimes={Math.max(1, repeatAyahCount)}
        surahTimes={repeatSurahCount}
        onStart={({ from: a, to, ayahTimes, surahTimes }) => {
          setListenOpen(false)
          setRepeatAyahCount(ayahTimes)
          setRepeatSurahCount(surahTimes)
          void voice.playSurah(surah, { from: a, to, ayahTimes, surahTimes })
        }}
        onClose={() => setListenOpen(false)}
      />

      {voice.session && !tafsir.footer ? (
        <AyahListenCard
          session={voice.session}
          surahName={SURAH_NAMES[voice.session.surah]}
          ayahCount={ayahsIn(voice.session.surah)}
          onToggle={() => (voice.session?.paused ? voice.resume() : voice.pause())}
          onSkip={voice.skip}
          onAyahTimes={(n) => { voice.setAyahTimes(n); setRepeatAyahCount(n) }}
          onRangeTimes={(n) => { voice.setRangeTimes(n); setRepeatSurahCount(n) }}
          onClose={voice.stop}
        />
      ) : null}

      {tafsir.footer ? (
        <AyahFooter
          content={tafsir.footer}
          onClose={() => { tafsir.close(); setSelected(null) }}
          tafsirStyle={tafsir.style}
          onTafsirStyle={tafsir.switchTo}
        />
      ) : null}
    </Screen>
  )
}

/** A page in its place beside the one being read: the next to the left, the last to the right. */
function Sheet({ page, turn, width, children }: {
  page: number
  turn: SharedValue<number>
  width: number
  children: React.ReactNode
}) {
  // A transform is not mirrored by RTL, so the book turns one way everywhere.
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: (turn.value - page) * width }] }))
  return <Animated.View style={[StyleSheet.absoluteFill, place]}>{children}</Animated.View>
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  btn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  headText: { flex: 1, alignItems: 'center' },
  headName: { fontWeight: '700' },
  headSub: { fontSize: 11, marginTop: 1 },
  pager: { flex: 1, overflow: 'hidden' },
  sizing: { position: 'absolute', top: 24, start: 0, end: 0, alignItems: 'center' },
  sizePill: { minHeight: 40, paddingHorizontal: 18, justifyContent: 'center', borderWidth: 1 },
  sizeTxt: { fontSize: 15, fontWeight: '700' },
  memo: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth,
  },
  memoText: { flex: 1 },
  memoTitle: { fontSize: 13, fontWeight: '700' },
  memoSub: { textAlign: 'left' },
  memoBtn: { minHeight: 38, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  exit: { position: 'absolute', start: 14 },
  toastWrap: { position: 'absolute', start: 16, end: 16, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1 },
  toastTxt: { fontSize: 13, fontWeight: '700' },
})
