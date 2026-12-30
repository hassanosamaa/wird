import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Image,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, useSegments } from 'expo-router'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { usePlayer } from '@/contexts/PlayerContext'
import { usePlayerTime } from '@/store/playerTime'
import { useTabBar } from '@/store/tabBar'
import { useFocus } from '@/store/focus'
import { Icon } from '@/components/Icons'
import { artFor } from '@/soundArt'
import { radioIdOf } from '@/radio'
import { RepeatSheet, type RepeatTarget } from '@/components/RepeatSheet'
import { SURAH_NAMES } from '@/api'
import { useAyahLoop, useAyatTiming } from '@/hooks/useAyatTiming'
import { useAyahRepeat } from '@/store/ayahRepeat'
import { useScrub } from '@/hooks/useScrub'


function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function clock(seconds: number): string {
  if (!seconds || !isFinite(seconds) || seconds < 0) return toArabicNum('0:00')
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const sec = String(Math.floor(seconds % 60)).padStart(2, '0')
  return toArabicNum(h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`)
}

/**
 * Where the reader left the card, and whether they put it away: kept for the
 * session, so it stays where it was put from one page to the next.
 */
let keptLift = 0
let keptHidden = false

/** The quieter white, on the card's picture. */
const SOFT = 'rgba(255,255,255,0.7)'

/** Where in the track, and how long is left: the only part that redraws as it plays. */
function SeekRow({ onSeek }: { onSeek: (f: number) => void }) {
  const time = usePlayerTime()
  // Followed under the finger, and the audio moved once on letting go.
  const seekBar = useScrub(onSeek)
  return (
    <View style={s.progress}>
      <View ref={seekBar.ref} style={s.barHit} {...seekBar.handlers}>
        <View style={[s.barTrack, seekBar.drag != null && s.barTrackActive]}>
          <View style={[s.barFill, { width: `${Math.min(100, (seekBar.shown ?? time.progress) * 100)}%` }]} />
        </View>
      </View>
      <View style={s.times}>
        <Text style={[s.time, { color: SOFT }]}>
          {clock(seekBar.shown != null ? seekBar.shown * time.duration : time.currentTime)}
        </Text>
        <Text style={[s.time, { color: SOFT }]}>
          {time.duration > 0 ? `‎-${clock(time.duration - time.currentTime)}` : ''}
        </Text>
      </View>
    </View>
  )
}

export function GlobalPlayer() {
  const player = usePlayer()
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const lowEnd = useLowEndDevice()
  const tabBarHeight = useTabBar((st) => st.height)
  const focus = useFocus((st) => st.on)
  const insets = useSafeAreaInsets()
  const segments = useSegments()

  /**
   * Whether a tab bar is actually on screen under this card.
   *
   * Asked of the route rather than of the bar's reported height, because a
   * pushed screen covers the tabs without unmounting them — that is how the
   * back gesture can slide them into view — so the bar goes on reporting its
   * height from underneath the reader all the while.
   */
  const overTabBar = segments[0] === '(tabs)' && tabBarHeight > 0

  /**
   * Where the bottom of the card sits.
   *
   * Above the tab bar where there is one, and in its place where there is
   * not — the reader and the settings have none, and the card was dropping to
   * the very bottom edge there, under the gesture bar. The same floor of
   * eight the bar itself uses, so with no bar the card comes to rest exactly
   * where it would have been rather than somewhere near it.
   */
  const liftedBy = overTabBar ? tabBarHeight : Math.max(insets.bottom, 8)

  const { current } = player

  /**
   * Repeating a single ayah is driven from here rather than from the
   * reader, so closing the page does not end the drill. A recitation is a
   * file per surah, and its number is carried on the track.
   */
  const surahId = current?.category === 'quran' ? Number(current.order) : 0

  /**
   * Skipping is for a queue someone is working through, not for a surah
   * they picked. Having chosen a reciter and a surah, the next thing
   * along is a surah they did not ask for, so the controls are not shown.
   */
  const isRecitation = current?.category === 'quran'
  const playingAyah = useAyatTiming(surahId)
  const { loop, setLoop } = useAyahRepeat()
  const [askRepeat, setAskRepeat] = useState(false)

  /** What is on repeat now, whichever kind it is. */
  const repeating: { target: RepeatTarget; times: number } | null =
    loop?.scope === 'one'
      ? { target: 'ayah', times: loop.times }
      : player.trackRepeatsLeft > 0
        ? { target: 'surah', times: player.trackRepeatsLeft + 1 }
        : null

  const applyRepeat = (target: RepeatTarget, times: number) => {
    setAskRepeat(false)
    if (target === 'surah') {
      // The two kinds would fight over the same playback, so one clears
      // the other rather than both running at once.
      setLoop(null)
      player.setTrackRepeats(times)
      return
    }
    player.setTrackRepeats(0)
    if (playingAyah == null) return
    setLoop({ scope: 'one', times, ayahNum: playingAyah, remaining: Math.max(0, times - 1) })
  }

  const clearRepeat = () => {
    setAskRepeat(false)
    setLoop(null)
    player.setTrackRepeats(0)
  }



  const onLoopFinish = useCallback(() => setLoop(null), [setLoop])
  useAyahLoop(surahId, loop, setLoop, onLoopFinish)

  /*
   * The card can be dragged up and down anywhere on the screen, and put away
   * into a small round button while the sound goes on playing.
   */
  const { height: SH } = useWindowDimensions()
  const [cardH, setCardH] = useState(112)
  const [hidden, setHiddenState] = useState(keptHidden)
  const setHidden = (h: boolean) => { keptHidden = h; setHiddenState(h) }
  const lift = useRef(new Animated.Value(keptLift)).current
  const from = useRef(keptLift)
  // How far up it may go: to just under the status bar.
  const highest = useRef(0)
  highest.current = -Math.max(0, SH - insets.top - 12 - cardH - (liftedBy + 6))
  const clampLift = (v: number) => Math.min(0, Math.max(highest.current, v))
  const drag = useMemo(() => PanResponder.create({
    // Up or down, clearly more than sideways: the seek bar keeps its sideways drag.
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderGrant: () => { lift.stopAnimation((v) => { from.current = v }) },
    onPanResponderMove: (_, g) => lift.setValue(clampLift(from.current + g.dy)),
    onPanResponderRelease: (_, g) => {
      const v = clampLift(from.current + g.dy)
      keptLift = v
      lift.setValue(v)
    },
    onPanResponderTerminationRequest: () => false,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lift])

  // Focus mode means the page and nothing else, this bar included. The audio
  // keeps playing; only its bar steps out of the way.
  if (focus) return null
  if (!current) return null
  // The audio page is the big version of this bar; both at once covered the
  // page's own controls.
  if (segments[0] === 'audio') return null
  // A reel is the whole screen, and silences what was playing.
  if ((segments as string[])[0] === 'reels') return null
  // The radio is its own player, with its own knobs.
  if (segments[0] === 'radio' && (segments as string[])[1] !== 'stations') return null

  const isLive = current.duration === 'مباشر'

  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const art = artFor(current.slug)
  // A station opens on the radio; everything else on the audio page.
  const stationId = radioIdOf(current.slug)
  const open = () => {
    if (!stationId) { router.push(`/audio/${current.slug}`); return }
    // From the stations page the radio is already there, underneath.
    if (segments[0] === 'radio') router.dismissTo({ pathname: '/radio', params: { id: stationId, on: '0', at: String(Date.now()) } })
    else router.push({ pathname: '/radio', params: { id: stationId } })
  }


  const WHITE = '#FFFFFF'

  if (hidden) {
    // Put away: a small round button with the picture, the sound still playing.
    return (
      <Animated.View
        {...drag.panHandlers}
        style={[s.bubble, { bottom: liftedBy + 6, transform: [{ translateY: lift }], ...shadows.md }]}
      >
        <TouchableOpacity onPress={() => setHidden(false)} onLongPress={player.toggle} activeOpacity={0.85} accessibilityLabel="إظهار المشغّل">
          <Image source={art} style={s.bubbleArt} resizeMode="cover" />
          <View style={s.bubbleShade}>
            <Icon name={player.playing ? 'pause' : 'play'} size={18} color={WHITE} />
          </View>
        </TouchableOpacity>
      </Animated.View>
    )
  }

  return (
    <>
      <Animated.View
        {...drag.panHandlers}
        onLayout={(e) => setCardH(Math.round(e.nativeEvent.layout.height))}
        style={[
          s.container,
          {
            // Laid out as an ordinary sibling it fell underneath the bar,
            // which put the thing being listened to below the navigation
            // rather than above it.
            bottom: liftedBy + 6,
            transform: [{ translateY: lift }],
            borderRadius: radius.xl,
            borderWidth,
            borderColor: 'rgba(255,255,255,0.18)',
            ...shadows.md,
          },
        ]}
      >
        {/* Tinted by its own picture, blurred, like a lock-screen player. */}
        <Image source={art} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={lowEnd ? 12 : 40} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.42)' }]} />
        {/* The grip: says the card can be moved. */}
        <View style={s.grip} />

        <View style={s.top}>
          <TouchableOpacity onPress={open} activeOpacity={0.8} style={s.artBox}>
            <Image source={art} style={s.artImg} resizeMode="cover" />
            {isLive && player.playing ? (
              <View style={[s.liveDot, { backgroundColor: colors.error }]} />
            ) : null}
          </TouchableOpacity>

          <View style={s.side}>
            <View style={s.headRow}>
              <TouchableOpacity onPress={open} activeOpacity={0.7} style={s.trackText}>
                <Text style={[s.trackTitle, { color: WHITE }]}>
                  {current.title}
                </Text>
                <Text style={[s.trackSub, { color: SOFT }]}>
                  {isLive ? 'بث مباشر' : current.sheikh}
                </Text>
              </TouchableOpacity>

              {/* What is being repeated, and how many times are left. */}
              {!isLive ? (
                <TouchableOpacity
                  onPress={() => setAskRepeat(true)}
                  hitSlop={8}
                  style={[
                    s.chip,
                    { backgroundColor: repeating ? alpha(colors.primary, 0.3) : 'rgba(255,255,255,0.14)' },
                  ]}
                >
                  <Icon name="repeat" size={13} color={repeating ? colors.primaryLight : WHITE} />
                  {repeating ? (
                    <Text style={[s.chipText, { color: colors.primaryLight }]}>
                      {toArabicNum(repeating.times) + '×'}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              ) : null}

              {/* Put away: the card folds into a small button, the sound goes on. */}
              <TouchableOpacity
                onPress={() => setHidden(true)}
                hitSlop={10}
                style={[s.chip, { backgroundColor: 'rgba(255,255,255,0.14)' }]}
                accessibilityLabel="إخفاء المشغّل"
              >
                <Icon name="chevron" size={14} color={WHITE} />
              </TouchableOpacity>

              {/* Dismiss: the only way to be rid of the bar short of leaving. */}
              <TouchableOpacity
                onPress={() => { setLoop(null); player.stop() }}
                hitSlop={10}
                style={[s.chip, { backgroundColor: 'rgba(255,255,255,0.14)' }]}
              >
                <Icon name="x" size={13} color={WHITE} />
              </TouchableOpacity>
            </View>

            <View style={s.controls}>
              {!isLive ? (
                <TouchableOpacity onPress={player.prev} hitSlop={8} style={s.ctrlBtn} accessibilityLabel="السابق">
                  <View style={s.mirror}><Icon name="rewind" size={22} color={WHITE} /></View>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={player.toggle} hitSlop={8} style={s.playBtn}>
                <Icon name={player.playing ? 'pause' : 'play'} size={28} color={WHITE} />
              </TouchableOpacity>
              {!isLive ? (
                <TouchableOpacity onPress={player.next} hitSlop={8} style={s.ctrlBtn} accessibilityLabel="التالي">
                  <View style={s.mirror}><Icon name="forward" size={22} color={WHITE} /></View>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        {/* Where in it, and how long is left. A live stream has no length. */}
        {!isLive ? (
          <SeekRow onSeek={player.seek} />
        ) : null}
      </Animated.View>

      <RepeatSheet
        visible={askRepeat}
        surahName={current.category === 'quran' ? (SURAH_NAMES[surahId] ?? current.title) : current.title}
        ayahNum={playingAyah}
        current={repeating}
        onConfirm={applyRepeat}
        onClear={clearRepeat}
        onClose={() => setAskRepeat(false)}
      />
    </>
  )
}

const s = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 10,
    right: 10,
    // Above the tab bar, below the settings panel.
    zIndex: 30,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 6,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grip: {
    position: 'absolute', top: 4, alignSelf: 'center', width: 36, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  bubble: {
    position: 'absolute', end: 14, zIndex: 30, width: 56, height: 56, borderRadius: 28,
    overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)',
  },
  bubbleArt: { width: 56, height: 56 },
  bubbleShade: {
    position: 'absolute', top: 0, start: 0, end: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  artBox: { width: 58, height: 58, borderRadius: 10, overflow: 'hidden' },
  artImg: { width: 58, height: 58 },
  liveDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  side: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackText: { flex: 1, minWidth: 0 },
  trackTitle: { fontSize: 14, fontWeight: '800', textAlign: 'left' },
  trackSub: { fontSize: 11, marginTop: 1, textAlign: 'left' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  chipText: { fontSize: 11, fontWeight: '700' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 0,
  },
  ctrlBtn: { padding: 4 },
  playBtn: { width: 38, height: 32, alignItems: 'center', justifyContent: 'center' },
  mirror: { transform: [{ scaleX: -1 }] },
  progress: { marginTop: 4 },
  barHit: { height: 16, justifyContent: 'center' },
  barTrackActive: { height: 8, borderRadius: 4 },
  barTrack: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.25)' },
  barFill: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 3, backgroundColor: '#FFFFFF' },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  time: { fontSize: 10, fontWeight: '600', fontVariant: ['tabular-nums'] },
})
