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
import { MadaniPage } from '@/components/MadaniPage'
import { PressableScale } from '@/components/PressableScale'
import { openSave } from '@/components/SaveSheet'
import { SurahListenSheet } from '@/components/SurahListenSheet'
import { Screen } from '@/components/ui'
import { usePlayer } from '@/contexts/PlayerContext'
import { hifzOfSurah } from '@/hifz'
import { useAyahVoice } from '@/hooks/useAyahVoice'
import { useAyatTiming } from '@/hooks/useAyatTiming'
import { useGoBack } from '@/hooks/useGoBack'
import { useKeepAwakeWhile, useNightShift, useReaderBrightness } from '@/hooks/useReadingComfort'
import { useTafsirPanel } from '@/hooks/useTafsirPanel'
import { MADANI_PAGES } from '@/madani'
import { ayahsIn } from '@/services/ayahAudio'
import { warmMadaniPage } from '@/services/madaniFonts'
import { useDaily } from '@/store/daily'
import { useFocus } from '@/store/focus'
import { useMemorize } from '@/store/memorize'
import { pagesToday, useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { pageOf, pageStart, type AyahPos } from '@/wird'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Amber over the page at night, as in the flowing mushaf. */
const NIGHT_TINT = '#FFC88A'
const TURN_MS = 240
/** Clear of the listening card, and of the app's own player bar. */
const CARD_ROOM = 270
const PLAYER_ROOM = 84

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
    markHere, removeBookmark, noteWirdMark, setLastRead, markPageRead,
    setRepeatAyahCount, setRepeatSurahCount,
  } = useQuranStore.getState()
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
  const page = pageOf(at)
  const turn = useSharedValue(page)

  /** To a page, or to an ayah on it. `slide`: turned, rather than jumped to. */
  const goTo = useCallback((pos: AyahPos, slide = false) => {
    const next = pageOf(pos)
    setAt(pos)
    turn.value = slide ? withTiming(next, { duration: TURN_MS }) : next
  }, [turn])
  const settle = useCallback((next: number) => {
    setAt((cur) => (pageOf(cur) === next ? cur : pageStart(next)))
    setAnchor(null)
    setSelected(null)
  }, [])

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
    void warmMadaniPage(page + 2)
    return () => clearTimeout(timer)
  }, [surah, ayah, page, setLastRead, markPageRead])

  // ── Turning the page ──────────────────────────────────────────────────────

  const [box, setBox] = useState({ w: 0, h: 0 })
  const from = useSharedValue(page)
  const pan = useMemo(() => Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-24, 24])
    .onStart(() => { from.value = Math.round(turn.value) })
    .onUpdate((e) => {
      if (box.w <= 0) return
      const moved = Math.max(-1, Math.min(1, e.translationX / box.w))
      turn.value = Math.max(0.85, Math.min(MADANI_PAGES + 0.15, from.value + moved))
    })
    .onEnd((e) => {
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

  // ── Listening ─────────────────────────────────────────────────────────────

  const voice = useAyahVoice(() =>
    showAlert(
      'تعذّر تشغيل الآية',
      'تأكد من الاتصال بالإنترنت، أو حمّل صوت القارئ للمصحف كله من الإعدادات.',
    ))
  const { current: track } = usePlayer()
  const recited = useAyatTiming(surah)
  const heardS = voice.playing?.surah ?? (recited != null ? surah : jumped?.[0]) ?? 0
  const heardA = voice.playing?.ayah ?? recited ?? jumped?.[1] ?? 0
  const active = useMemo<AyahPos | null>(() => (heardS ? [heardS, heardA] : null), [heardS, heardA])

  // The page turns with the recitation — unless the reader has turned away
  // from it, in which case they are left where they are.
  const voicePage = voice.playing ? pageOf([voice.playing.surah, voice.playing.ayah]) : null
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
          <HeaderBtn icon="expand" label="وضع التركيز" onPress={() => setFocusMode(true)} />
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

      <GestureDetector gesture={pan}>
        <View
          style={[s.pager, { marginBottom: foot }]}
          onLayout={(e) => {
            const { width: w, height: h } = e.nativeEvent.layout
            setBox((b) => (Math.abs(b.w - w) < 1 && Math.abs(b.h - h) < 1 ? b : { w, h }))
          }}
        >
          {box.w > 0 ? [page - 1, page, page + 1]
            .filter((p) => p >= 1 && p <= MADANI_PAGES)
            .map((p) => (
              <Sheet key={p} page={p} turn={turn} width={box.w}>
                <MadaniPage
                  page={p}
                  current={p === page}
                  width={box.w}
                  height={box.h}
                  bottomPad={voice.session ? CARD_ROOM : 0}
                  active={active}
                  selected={selected}
                  marks={marks}
                  onPress={openMenu}
                />
              </Sheet>
            )) : null}
        </View>
      </GestureDetector>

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
  exit: { position: 'absolute', start: 14 },
  toastWrap: { position: 'absolute', start: 16, end: 16, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1 },
  toastTxt: { fontSize: 13, fontWeight: '700' },
})
