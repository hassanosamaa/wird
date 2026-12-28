import React, { useEffect, useMemo, useRef } from 'react'
import { Image, Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Line } from 'react-native-svg'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, radioInk } from '@/theme/tokens'

const BODY = require('../../../assets/radio/radio-body.webp')

/** The picture's own size, and where it was cut from the 864×1152 original. */
export const RADIO_W = 584
export const RADIO_H = 1024
const CUT_X = 140
const CUT_Y = 66

/** Ar-Ra'd 28, as the mushaf writes it. */
const VERSE = 'أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ'

/** The scale's two ends, and the parts, all measured on the original. */
const SCALE_FROM = 247
const SCALE_TO = 617
const WAVE = { x: 328, y: 800, r: 62 }
const VOLUME = { x: 543, y: 800, r: 52 }
/** A station for every this much of a turn. */
const DEG_PER_STATION = 15
/** The volume knob runs from its first mark to its last. */
const VOLUME_SWEEP = 270

const TICKS = 40

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

interface Props {
  /** Width on screen; the height follows the picture. */
  width: number
  title: string
  status: string
  /** Sounding: the lamp on the display is lit. */
  live: boolean
  /** Sounding or about to: the brass button shows pause. */
  on: boolean
  index: number
  count: number
  volume: number
  lit: boolean
  favorite: boolean
  timerOn: boolean
  onTune: (index: number) => void
  onVolume: (v: number) => void
  onPlay: () => void
  onLight: () => void
  onTimer: () => void
  onFavorite: () => void
}

/**
 * The old wooden radio: one picture with nothing written on it, and
 * everything that changes drawn over it.
 *
 * Every part is placed by a transform from the middle. `left` is swapped in
 * RTL and the picture is not, and a transform is the one offset that means
 * the same side of the screen either way.
 */
export function RadioSet(p: Props) {
  const { typography } = useTokens()
  const k = p.width / RADIO_W
  const last = Math.max(0, p.count - 1)

  /** A box centred on a point of the original picture. */
  const at = (cx: number, cy: number, w: number, h: number): ViewStyle => ({
    position: 'absolute',
    top: (cy - CUT_Y - h / 2) * k,
    start: ((RADIO_W - w) / 2) * k,
    width: w * k,
    height: h * k,
    transform: [{ translateX: (cx - CUT_X - RADIO_W / 2) * k }],
  })
  const type = (size: number, color: string): TextStyle => ({
    fontSize: size * k, lineHeight: size * k * 1.5, color, textAlign: 'center',
  })

  const print = p.lit ? radioInk.print : radioInk.glowSoft
  const mark = p.lit ? radioInk.mark : alpha(radioInk.glowSoft, 0.6)

  // ── The needle ────────────────────────────────────────────────────────────
  const spanPx = (SCALE_TO - SCALE_FROM) * k
  const frac = last > 0 ? p.index / last : 0
  const needle = useSharedValue(frac)
  useEffect(() => { needle.value = withTiming(frac, { duration: 220 }) }, [frac, needle])
  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (needle.value - 0.5) * spanPx }],
  }), [spanPx])

  /* Dragged or tapped along the scale, for going far at once. The box is
     exactly the scale's width, and a gesture's x is physical. */
  const live = useRef(p)
  live.current = p
  const scaleGesture = useMemo(() => {
    const go = (x: number) => {
      const { index, count, onTune } = live.current
      if (count < 2) return
      const next = Math.round(clamp(x / spanPx, 0, 1) * (count - 1))
      if (next !== index) onTune(next)
    }
    return Gesture.Race(
      Gesture.Pan().onUpdate((e) => go(e.x)).runOnJS(true),
      Gesture.Tap().onEnd((e) => go(e.x)).runOnJS(true),
    )
  }, [spanPx])

  const scaleMarks = useMemo(() => (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SCALE_TO - SCALE_FROM} 26`}>
      {Array.from({ length: TICKS + 1 }, (_, i) => {
        const x = 1 + (i / TICKS) * (SCALE_TO - SCALE_FROM - 2)
        const major = i % 10 === 0
        return (
          <Line
            key={i} x1={x} x2={x} y1={major ? 2 : 10} y2={26}
            stroke={major ? print : mark} strokeWidth={major ? 2.4 : 1.4}
          />
        )
      })}
    </Svg>
  ), [print, mark])

  return (
    <View style={{ width: p.width, height: RADIO_H * k }}>
      <Image source={BODY} style={{ width: p.width, height: RADIO_H * k }} resizeMode="stretch" />

      <View style={[at(433, 295, 450, 120), s.center]} pointerEvents="none">
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[type(42, radioInk.brass), s.raised, { fontFamily: typography.arabicQuran, lineHeight: 92 * k }]}
        >
          {VERSE}
        </Text>
      </View>

      {/* The dark display: what is on. */}
      <View style={[at(433, 444, 384, 100), s.center]} pointerEvents="none">
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[type(29, radioInk.glow), s.bold, !p.lit && s.dim]}
        >
          {p.title}
        </Text>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[type(20, radioInk.glowSoft), !p.lit && s.dim]}
        >
          {p.status}
        </Text>
      </View>
      <View
        pointerEvents="none"
        style={[
          at(235, 408, 11, 11),
          { borderRadius: 6 * k, backgroundColor: p.live ? radioInk.glow : alpha(radioInk.glowSoft, 0.25) },
        ]}
      />

      {/* The scale: where this station sits among the rest. */}
      {!p.lit ? (
        <View
          pointerEvents="none"
          style={[at(433.5, 599, 432, 166), { borderRadius: 8 * k, backgroundColor: alpha(radioInk.shade, 0.8) }]}
        />
      ) : null}
      <View style={[at(433, 545, 384, 34), s.center]} pointerEvents="none">
        <Text allowFontScaling={false} numberOfLines={1} style={[type(20, print), s.bold]}>
          {p.count ? `المحطة ${toArabicNum(p.index + 1)} من ${toArabicNum(p.count)}` : 'المحطة'}
        </Text>
      </View>
      <View style={at(432, 599, SCALE_TO - SCALE_FROM, 26)} pointerEvents="none">{scaleMarks}</View>
      {p.count > 4 ? [0, 0.25, 0.5, 0.75, 1].map((f) => (
        <View key={f} style={[at(SCALE_FROM + f * (SCALE_TO - SCALE_FROM), 634, 56, 30), s.center]} pointerEvents="none">
          <Text allowFontScaling={false} style={[type(18, print), s.bold]}>
            {toArabicNum(1 + Math.round(f * last))}
          </Text>
        </View>
      )) : null}
      <View style={[at(432, 606, SCALE_TO - SCALE_FROM, 66), s.center]} pointerEvents="none">
        <Animated.View style={[{ width: 4 * k, height: 66 * k, borderRadius: 2 * k, backgroundColor: radioInk.needle }, needleStyle]} />
      </View>
      <GestureDetector gesture={scaleGesture}>
        <View style={at(432, 604, SCALE_TO - SCALE_FROM, 130)} collapsable={false} />
      </GestureDetector>

      <Knob
        box={at(WAVE.x, WAVE.y, 196, 170)}
        r={WAVE.r * k}
        angle={(p.index * DEG_PER_STATION) % 360}
        step={DEG_PER_STATION}
        onSteps={(n) => {
          const { index, count, onTune } = live.current
          const next = clamp(index + n, 0, Math.max(0, count - 1))
          if (next !== index) onTune(next)
        }}
        label="الموجة"
        value={p.title}
      />
      <Knob
        box={at(VOLUME.x, VOLUME.y, 176, 170)}
        r={VOLUME.r * k}
        angle={(p.volume - 0.5) * VOLUME_SWEEP}
        step={VOLUME_SWEEP / 50}
        a11ySteps={5}
        onSteps={(n) => {
          const { volume, onVolume } = live.current
          const next = clamp(Math.round(volume * 50 + n) / 50, 0, 1)
          if (next !== volume) onVolume(next)
        }}
        label="الصوت"
        value={`${toArabicNum(Math.round(p.volume * 100))}٪`}
      />
      {([[WAVE.x, 'الموجة'], [VOLUME.x, 'الصوت']] as const).map(([x, label]) => (
        <View key={label} style={[at(x, 891, 140, 30), s.center]} pointerEvents="none">
          <Text allowFontScaling={false} style={[type(20, radioInk.brass), s.bold]}>{label}</Text>
        </View>
      ))}

      <Key box={at(271.5, 971, 76, 68)} k={k} icon="bulb" label="إضاءة الراديو" on={p.lit} onPress={p.onLight} />
      <Key box={at(389, 971, 145, 68)} k={k} icon={p.on ? 'pause' : 'play'} label={p.on ? 'إيقاف' : 'تشغيل'} brass onPress={p.onPlay} />
      <Key box={at(507.5, 971, 76, 68)} k={k} icon="timer" label="مؤقت النوم" on={p.timerOn} onPress={p.onTimer} />
      <Key box={at(591, 971, 76, 68)} k={k} icon={p.favorite ? 'favoriteOn' : 'favorite'} label="المفضلة" on={p.favorite} onPress={p.onFavorite} />
    </View>
  )
}

interface KnobProps {
  box: ViewStyle
  r: number
  /** Where its mark points, clockwise from the top. */
  angle: number
  /** Degrees of turning to a step. */
  step: number
  onSteps: (n: number) => void
  /** Steps a screen reader's one move is worth. */
  a11ySteps?: number
  label: string
  value: string
}

/** A brass knob, turned round with a finger. The brass is the picture's; only its mark is drawn. */
function Knob({ box, r, angle, step, onSteps, a11ySteps = 1, label, value }: KnobProps) {
  const w = box.width as number
  const h = box.height as number
  const steps = useRef(onSteps)
  steps.current = onSteps
  const was = useRef(0)
  const owed = useRef(0)

  const gesture = useMemo(() => {
    const bearing = (x: number, y: number) => (Math.atan2(y - h / 2, x - w / 2) * 180) / Math.PI
    return Gesture.Pan()
      .minDistance(4)
      .onStart((e) => { was.current = bearing(e.x, e.y); owed.current = 0 })
      .onUpdate((e) => {
        const now = bearing(e.x, e.y)
        // The short way round, so passing the half-turn is not a leap back.
        owed.current += ((now - was.current + 540) % 360) - 180
        was.current = now
        const n = Math.trunc(owed.current / step)
        if (n === 0) return
        owed.current -= n * step
        steps.current(n)
      })
      .runOnJS(true)
  }, [w, h, step])

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[box, s.center]}
        collapsable={false}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onSteps(e.nativeEvent.actionName === 'increment' ? a11ySteps : -a11ySteps)}
      >
        <View style={{ width: r * 2, height: r * 2, alignItems: 'center', transform: [{ rotate: `${angle}deg` }] }}>
          <View style={{ marginTop: r * 0.16, width: r * 0.09, height: r * 0.42, borderRadius: r * 0.05, backgroundColor: radioInk.cut }} />
        </View>
      </View>
    </GestureDetector>
  )
}

/** One of the four keys along the foot: it darkens as it is pushed in. */
function Key({ box, k, icon, label, on, brass, onPress }: {
  box: ViewStyle; k: number; icon: IconName; label: string; on?: boolean; brass?: boolean; onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      style={box}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={on == null ? undefined : { selected: on }}
    >
      {({ pressed }) => (
        <View style={[s.key, { borderRadius: 5 * k, backgroundColor: pressed ? alpha(radioInk.shade, 0.35) : 'transparent' }]}>
          <Icon
            name={icon}
            size={(brass ? 38 : 30) * k}
            color={brass ? radioInk.cut : on ? radioInk.glow : alpha(radioInk.brass, 0.6)}
          />
        </View>
      )}
    </Pressable>
  )
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  key: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
  dim: { opacity: 0.6 },
  raised: { textShadowColor: alpha(radioInk.shade, 0.8), textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 3 },
})
