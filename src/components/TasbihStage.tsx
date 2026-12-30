import React, { useEffect, useRef, useState } from 'react'
import { AppState, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import Svg, { Path } from 'react-native-svg'
import { LinearGradient } from 'expo-linear-gradient'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { dhikrEnglish } from '@/dhikrEnglish'
import { useTasbih } from '@/store/tasbih'
import { useTasbihAuto } from '@/store/tasbihAuto'

const ART = require('../../assets/tasabih.jpg')
/** Dry land, rain, a river, a garden — walked through one share per count. */
const VIDEO = require('../../assets/tasbih-video.mp4')

/*
 * The picture's own geometry, measured on the 736 × 1308 original: its
 * rings share one centre, the bright ring the beads ride on has radius 506,
 * and the dark core the count sits in has radius ~105.
 */
const IMG_W = 736
const IMG_H = 1308
const CX = 373
const CY = 1073
const RING_R = 506
const CORE_R = 105

/** A bead's radius in picture pixels. */
const BEAD_R = 20

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]).replace('.', '٫')
}

/** The auto beads' slowest and fastest, and a step of the − and +. */
const PACE_MIN = 0.8
const PACE_MAX = 20
const PACE_STEP = 0.25

/**
 * How long a dhikr takes said aloud at an easy pace, from its length:
 * «سبحان الله» about a second and a half, a long one longer.
 */
function paceFor(text?: string): number {
  const len = text?.trim().length ?? 0
  const sec = 0.6 + len * 0.09
  return Math.round(Math.min(12, Math.max(1.2, sec)) / PACE_STEP) * PACE_STEP
}

/** "1.5" → «١٫٥», with no trailing zeros. */
function paceLabel(sec: number): string {
  return toArabicNum(String(Number(sec.toFixed(2))))
}

const AUTO_AWAKE = 'tasbih-auto'

/**
 * The tasbih on its picture: the dhikr at the top, the beads riding the
 * bright ring — each tap slides the whole string one bead along it, from the
 * left towards the right like a misbaha passing through the fingers — and
 * the count in the picture's dark core. A tap anywhere on the picture counts.
 */
export function TasbihStage({ text, count, goal, done, onTap, footer, right }: {
  text?: string
  count: number
  goal: number
  done: boolean
  onTap: () => void
  /** Controls at the bottom of the screen. */
  footer?: React.ReactNode
  /** Beside the back button. */
  right?: React.ReactNode
}) {
  const router = useRouter()
  const { typography, colors } = useTokens()
  const insets = useSafeAreaInsets()
  const { width: W, height: H } = useWindowDimensions()

  // The picture covers the screen, centred: its points mapped to the screen.
  const scale = Math.max(W / IMG_W, H / IMG_H)
  const offX = (W - IMG_W * scale) / 2
  const offY = (H - IMG_H * scale) / 2
  // The count sits in a disc below the middle, where the garden opens out.
  const cx = W / 2
  const cy = H * 0.6
  const coreR = Math.min(84, W * 0.2)
  void offX; void offY; void scale

  // One step of the string per tap; snapped back after, which looks the same.
  const shift = useSharedValue(0)
  const pulse = useSharedValue(0)
  const last = useRef(count)
  useEffect(() => {
    const forward = count > last.current
    last.current = count
    if (!forward) { shift.value = 0; return }
    shift.value = 0
    shift.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) shift.value = 0
    })
    pulse.value = withSequence(withTiming(1, { duration: 90 }), withTiming(0, { duration: 380 }))
  }, [count, shift, pulse])

  const english = dhikrEnglish(text)
  // Short adhkar large; the long ones step down so every word stays on screen.
  const len = text?.length ?? 0
  const dhikrSize = len <= 22 ? 36 : len <= 40 ? 30 : len <= 70 ? 25 : len <= 120 ? 21 : 18

  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.06 }] }))

  /*
   * The auto beads: they count on their own at the dhikr's pace, so the
   * tongue says it and the hand rests. A gold bar fills for each count and
   * the bead drops as it fills — say it while the bar runs. A tap on the
   * screen pauses and resumes; done, they stop.
   */
  const key = text?.trim() ?? ''
  const savedPace = useTasbih((st) => st.autoPace[key])
  const setAutoPace = useTasbih((st) => st.setAutoPace)
  const pace = savedPace ?? paceFor(text)
  const [auto, setAuto] = useState(false)
  const [paused, setPaused] = useState(false)
  // Out of the app the beads over other apps count, not these (see tasbihBubble).
  const [away, setAway] = useState(false)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') setAway(true)
      else if (st === 'active') setAway(false)
    })
    return () => sub.remove()
  }, [])
  const counting = auto && !paused && !done
  const running = counting && !away
  useEffect(() => {
    useTasbihAuto.setState({ pace: counting ? pace : null })
    return () => useTasbihAuto.setState({ pace: null })
  }, [counting, pace])
  // Stopped out there, they come back stopped.
  useEffect(() => useTasbihAuto.subscribe((st, was) => {
    if (st.back !== was.back && st.back?.held) setPaused(true)
  }), [])
  const beat = useSharedValue(0)
  const tapRef = useRef(onTap)
  tapRef.current = onTap

  // A different dhikr, or the count reached: the auto beads stop.
  useEffect(() => { setAuto(false); setPaused(false) }, [key])
  useEffect(() => { if (done) setAuto(false) }, [done])

  // One count each pace, the bar filling towards it; restarted by every count
  // (a change of pace too), cleared on pause, on stop and on leaving.
  useEffect(() => {
    if (!running) {
      cancelAnimation(beat)
      beat.value = withTiming(0, { duration: 200 })
      return
    }
    const ms = pace * 1000
    beat.value = 0
    beat.value = withTiming(1, { duration: ms, easing: Easing.linear })
    const t = setTimeout(() => tapRef.current(), ms)
    return () => clearTimeout(t)
  }, [running, count, pace, beat])

  // The screen stays lit while they count: a dark screen would look stopped.
  useEffect(() => {
    if (!running) return
    activateKeepAwakeAsync(AUTO_AWAKE).catch(() => {})
    return () => { deactivateKeepAwake(AUTO_AWAKE).catch(() => {}) }
  }, [running])

  const beatStyle = useAnimatedStyle(() => ({ width: `${beat.value * 100}%` }))
  const nudge = (by: number) => {
    const next = Math.min(PACE_MAX, Math.max(PACE_MIN, Math.round((pace + by) / PACE_STEP) * PACE_STEP))
    if (key) setAutoPace(key, next)
  }
  const press = () => {
    if (auto) setPaused((p) => !p)
    else onTap()
  }

  return (
    <Pressable
      style={s.fill}
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={auto ? (paused ? 'كمّل التسبيح التلقائي' : 'وقّف التسبيح التلقائي') : 'سبّح'}
    >
      <StatusBar style="light" />
      {/* Laid out left-to-right on purpose: every position here is measured
          on the picture, and the app's forced RTL would swap each «left» for
          «right» — which pushed the beads off the right edge. The Arabic text
          inside still runs right-to-left (writingDirection). */}
      <View style={[s.fill, s.ltr, { backgroundColor: '#000000' }]}>
        {/* The video, a share further along with every count; still when the counting stops. */}
        <TasbihVideo fraction={goal > 0 ? Math.min(1, count / goal) : 0} />
        {/* Dark at the top and the foot, for the dhikr and the controls. */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']}
          locations={[0, 0.42, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/*
          The dhikr, and the count right under it — no disc: large gold
          numerals with «/ 100» small beside them, on the sky above the land.
        */}
        <View pointerEvents="none" style={[s.textBlock, { top: insets.top + Math.max(70, H * 0.13) }]}>
          {/* The whole dhikr, never cut: a long one simply sets smaller. */}
          {text ? (
            <Text style={[s.dhikr, { fontFamily: typography.arabicBookBold, fontSize: dhikrSize, lineHeight: dhikrSize * 1.9 }]}>
              {text}
            </Text>
          ) : null}
          {/* How it is said and what it means, in English, as on the picture. */}
          {english ? (
            <>
              <Text style={s.say}>{english.say}</Text>
              <Text style={s.means}>{english.means}</Text>
            </>
          ) : null}
          <Animated.View style={[s.countRow, coreStyle]}>
            <Text style={s.countLine}>
              <Text style={[s.count, { color: done ? colors.success : '#E8C46E', fontFamily: typography.arabicBookBold }]}>
                {toArabicNum(count)}
              </Text>
              <Text style={s.goal}>{`  / ${toArabicNum(goal)}`}</Text>
            </Text>
            {done ? <Text style={[s.doneTxt, { color: colors.success }]}>تمّ — تقبّل الله</Text> : null}
          </Animated.View>
          {auto ? (
            <View style={s.beatTrack}>
              <Animated.View style={[s.beatFill, beatStyle]} />
            </View>
          ) : null}
          {auto ? (
            <Text style={s.autoHint}>{paused ? 'متوقّف — دوس على الشاشة عشان تكمّل' : 'قول الذكر مع الشريط · دوس على الشاشة عشان توقّف'}</Text>
          ) : null}
        </View>

        {/* Back, and whatever sits beside it. */}
        <View style={[s.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
          <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9}>
            <View style={s.back}>
              <Icon name="arrow" size={18} color="#FFFFFF" />
            </View>
          </PressableScale>
          <View style={s.fill} pointerEvents="none" />
          {/* The pace, beside the switch, only while the auto beads are on. */}
          {auto ? (
            <View style={s.pace}>
              <PressableScale onPress={() => nudge(PACE_STEP)} haptic="Light" scaleTo={0.85} accessibilityLabel="أبطأ">
                <View style={s.paceBtn}><Icon name="plus" size={14} color="#FFFFFF" /></View>
              </PressableScale>
              <Text style={s.paceTxt}>{paceLabel(pace)} ث</Text>
              <PressableScale onPress={() => nudge(-PACE_STEP)} haptic="Light" scaleTo={0.85} accessibilityLabel="أسرع">
                <View style={s.paceBtn}><Text style={s.minus}>−</Text></View>
              </PressableScale>
            </View>
          ) : null}
          {done ? null : (
            <PressableScale
              onPress={() => { setAuto((a) => !a); setPaused(false) }}
              haptic="Light"
              scaleTo={0.93}
              accessibilityLabel={auto ? 'اقفل التسبيح التلقائي' : 'سبّح تلقائي من غير ما تدوس'}
            >
              <View style={[s.autoBtn, auto && s.stageBtnOn]}>
                <Icon name={auto ? 'pause' : 'play'} size={14} color={auto ? '#1A1206' : '#FFFFFF'} />
                <Text style={[s.stageBtnTxt, { color: auto ? '#1A1206' : '#FFFFFF' }]}>تلقائي</Text>
              </View>
            </PressableScale>
          )}
          {right}
        </View>

        {footer ? (
          <View style={[s.footer, { paddingBottom: insets.bottom + 14 }]} pointerEvents="box-none">
            {footer}
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

/**
 * The tasbih's video, walked through by the count.
 *
 * The whole video is the whole target: at 100 each count moves it a
 * hundredth on, at 33 a thirty-third. A count plays the video forward to
 * its new place and stops there; counting fast it plays a little faster to
 * keep up, and when the counting stops, so does the video. Undo goes back.
 */
function TasbihVideo({ fraction }: { fraction: number }) {
  const player = useVideoPlayer(VIDEO, (p) => {
    p.muted = true
    p.loop = false
  })
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  /** Where the video should come to rest, in seconds. */
  const goal = useRef(0)
  const placed = useRef(false)

  /** Faster the further behind it is — never slower than real time, never a blur. */
  const rateFor = (gap: number) => (gap > 6 ? 4 : gap > 4 ? 3 : gap > 2.5 ? 2 : gap > 1.6 ? 1.5 : 1)

  const target = () => {
    const d = player.duration
    return d > 0 ? Math.min(d - 0.05, Math.max(0, fraction * d)) : 0
  }

  // Opened mid-count: straight to where the count has reached.
  useEffect(() => {
    if (status !== 'readyToPlay' || placed.current) return
    placed.current = true
    goal.current = target()
    player.currentTime = goal.current
    player.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  /** The speed last given — changed only in whole steps, never every frame
   *  (Android's player stalls when its speed is reset many times a second). */
  const rate = useRef(1)
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopTicker = () => {
    if (ticker.current) clearInterval(ticker.current)
    ticker.current = null
  }
  useEffect(() => stopTicker, [])

  /** While travelling: stop on arriving, keep pace, and restart a stalled player. */
  const tick = () => {
    let now = 0
    try { now = player.currentTime } catch { stopTicker(); return }
    const gap = goal.current - now
    if (gap <= 0.03) {
      if (player.playing) player.pause()
      stopTicker()
      return
    }
    const r = rateFor(gap)
    if (r !== rate.current) {
      rate.current = r
      try { player.playbackRate = r } catch { /* rate unsupported: real time */ }
    }
    if (!player.playing) player.play()
  }

  // Each count: on to the new place (or back, for an undo).
  useEffect(() => {
    if (!placed.current) return
    const next = target()
    const now = player.currentTime
    goal.current = next
    if (next < now - 0.05) {
      stopTicker()
      player.pause()
      player.currentTime = next
      return
    }
    if (next > now + 0.01) {
      tick()
      if (!ticker.current) ticker.current = setInterval(tick, 60)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fraction])

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
      />
    </View>
  )
}

/** A control on the picture: pale glass on the dark, the same in light and dark mode. */
export function StageButton({ icon, label, onPress, active = false }: {
  icon: React.ComponentProps<typeof Icon>['name']
  label: string
  onPress: () => void
  active?: boolean
}) {
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.95} style={s.fill}>
      <View style={[s.stageBtn, active && s.stageBtnOn]}>
        <Icon name={icon} size={15} color={active ? '#1A1206' : '#FFFFFF'} />
        <Text style={[s.stageBtnTxt, { color: active ? '#1A1206' : '#FFFFFF' }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/** The counts to choose from, as a row of pills on the picture. */
export function StageCounts({ value, options, onPick }: {
  value: number
  options: number[]
  onPick: (n: number) => void
}) {
  return (
    <View style={s.counts}>
      {options.map((n) => {
        const on = n === value
        return (
          <PressableScale key={n} onPress={() => onPick(n)} haptic="Light" scaleTo={0.95} style={s.fill}>
            <View style={[s.countPill, on && s.stageBtnOn]}>
              <Text style={[s.countPillTxt, { color: on ? '#1A1206' : '#FFFFFF' }]}>{toArabicNum(n)}</Text>
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

/**
 * One gold bead on the thread; slides one step along it as `shift` runs
 * 0 → 1. The bead whose turn it is — the one passing the top of the ring —
 * swells and glows as it arrives there and settles as it moves on, and gives
 * a little extra pulse on each tap.
 */
function Bead({ index, shift, pulse, cx, cy, r, size, from, to, step, mark }: {
  index: number
  shift: SharedValue<number>
  pulse: SharedValue<number>
  cx: number
  cy: number
  r: number
  size: number
  from: number
  to: number
  step: number
  /** The angle where a bead is "on turn". */
  mark: number
}) {
  const style = useAnimatedStyle(() => {
    const deg = from + (index + shift.value) * step
    const rad = (deg * Math.PI) / 180
    // Fade in at the start of the arc and out at its end, so the string
    // seems to run on past both edges.
    const t = (deg - from) / (to - from)
    const opacity = t < 0 ? 0 : t < 0.06 ? t / 0.06 : t > 1 ? 0 : t > 0.94 ? (1 - t) / 0.06 : 1
    // 1 right on the mark, falling to 0 a bead's step away.
    const near = Math.max(0, 1 - Math.abs(deg - mark) / step)
    // Modest, now the beads sit close: it should rise, not shoulder its neighbours.
    const grow = 1 + near * 0.2 + near * pulse.value * 0.08
    return {
      opacity,
      transform: [
        { translateX: cx + r * Math.cos(rad) - size },
        { translateY: cy + r * Math.sin(rad) - size },
        { scale: grow },
      ],
    }
  })
  const glow = useAnimatedStyle(() => {
    const deg = from + (index + shift.value) * step
    const near = Math.max(0, 1 - Math.abs(deg - mark) / step)
    return { opacity: near * (0.55 + pulse.value * 0.45) }
  })
  const d = size * 2
  return (
    <Animated.View pointerEvents="none" style={[s.beadBox, { width: d, height: d }, style]}>
      {/* The halo of the bead on turn. */}
      <Animated.View
        style={[
          s.halo,
          { width: d * 1.6, height: d * 1.6, borderRadius: d, left: -d * 0.3, top: -d * 0.3 },
          glow,
        ]}
      />
      <View style={[s.bead, { width: d, height: d, borderRadius: size }]}>
        <LinearGradient
          // Ivory pearl, as in the photo the reader chose: bright where the
          // light falls, warm grey where it turns away.
          colors={['#FFFFFF', '#F6F1E6', '#DCD3C2', '#A89F8E']}
          locations={[0, 0.35, 0.75, 1]}
          start={{ x: 0.2, y: 0.05 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[s.beadShine, { width: size * 0.62, height: size * 0.46, borderRadius: size }]} />
      </View>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  ltr: { direction: 'ltr' },
  textBlock: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  countRow: { alignItems: 'center', marginTop: 6 },
  countLine: { textAlign: 'center', writingDirection: 'rtl', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 10 },
  count: { fontSize: 64, lineHeight: 92 },
  goal: { fontSize: 20, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  doneTxt: { fontSize: 15, fontWeight: '800', marginTop: -4 },
  dhikr: { color: '#FFFFFF', textAlign: 'center', writingDirection: 'rtl', paddingVertical: 4, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 12 },
  say: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', textAlign: 'center', writingDirection: 'ltr', marginTop: 4, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8 },
  means: { color: 'rgba(255,255,255,0.85)', fontSize: 13, textAlign: 'center', writingDirection: 'ltr', marginTop: 2, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8 },
  // The controls keep the app's right-to-left order inside the LTR stage.
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, direction: 'rtl' },
  back: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  beatTrack: {
    width: '60%', height: 4, borderRadius: 2, marginTop: 10, overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.18)', direction: 'rtl',
  },
  beatFill: { height: 4, borderRadius: 2, backgroundColor: '#E8C46E' },
  autoHint: {
    color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600', textAlign: 'center',
    writingDirection: 'rtl', marginTop: 8, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8,
  },
  autoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  pace: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 4, borderRadius: 20, marginEnd: 8,
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  paceBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  paceTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', minWidth: 34, textAlign: 'center' },
  minus: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', lineHeight: 20 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, gap: 10, direction: 'rtl' },
  beadBox: { position: 'absolute', left: 0, top: 0 },
  bead: {
    overflow: 'hidden',
    borderWidth: 0.6, borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: '#EEE8DC',
  },
  halo: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.22)' },
  stageBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 44, borderRadius: 999, paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  stageBtnOn: { backgroundColor: '#E8D9B0', borderColor: '#E8D9B0' },
  stageBtnTxt: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  counts: { flexDirection: 'row', gap: 8 },
  countPill: {
    paddingVertical: 10, borderRadius: 999, alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  countPillTxt: { fontSize: 16, fontWeight: '800' },
  beadShine: { position: 'absolute', top: '12%', left: '20%', backgroundColor: 'rgba(255,255,255,0.7)', transform: [{ rotate: '-25deg' }] },
})
