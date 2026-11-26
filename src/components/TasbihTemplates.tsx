import React, { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { TasbihBeads } from '@/components/TasbihBeads'

/**
 * How the beads look on the tasbih screen. Chosen in Settings.
 *
 * - `cosmos`: the misbaha, glowing, on a field of stars.
 * - `load`:   a man bowed under a heavy bowl, who straightens and walks on
 *             freely as the count comes in — dhikr lifting the burden.
 */
export type TasbihTemplate = 'load' | 'cosmos'

export const TASBIH_TEMPLATES: { id: TasbihTemplate; label: string }[] = [
  { id: 'cosmos', label: 'السبحة المضيئة' },
  { id: 'load', label: 'الحمل الخفيف' },
]

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Same rule as the screen: how many beads one lap of the strand holds. */
function lapSize(target: number): number {
  if (target <= 34) return target
  if (target % 33 === 0) return 33
  if (target % 25 === 0) return 25
  return 33
}

const STAGE = 260

interface StageProps {
  template: TasbihTemplate
  count: number
  target: number
  onTap: () => void
}

/** The chosen template. Tapping anywhere on it counts one. */
export function TasbihStage({ template, count, target, onTap }: StageProps) {
  // A small give under the thumb, so every tap is felt by the eye too.
  const press = useRef(new Animated.Value(1)).current
  const down = () => {
    onTap()
    press.setValue(0.97)
    Animated.spring(press, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start()
  }

  return (
    <Pressable onPressIn={down} accessibilityRole="button" accessibilityLabel="سبّح">
      <Animated.View style={[s.stage, { transform: [{ scale: press }] }]}>
        {template === 'load' ? (
          <LoadStage count={count} target={target} />
        ) : (
          <CosmosStage count={count} target={target} />
        )}
      </Animated.View>
    </Pressable>
  )
}

/* ── cosmos ─────────────────────────────────────────────────────────────── */

/** Fixed star positions: a seeded scatter, so they do not jump on re-render. */
function stars(n: number, size: number) {
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  return Array.from({ length: n }, () => ({
    x: rnd() * size,
    y: rnd() * size,
    r: 0.5 + rnd() * 1.3,
    o: 0.25 + rnd() * 0.6,
  }))
}

function CosmosStage({ count, target }: { count: number; target: number }) {
  const { colors } = useTokens()
  const perLap = lapSize(target)
  const done = count >= target
  const inLap = done ? perLap : count % perLap
  const field = useMemo(() => stars(46, STAGE), [])

  // The glow breathes a little brighter with each bead.
  const glow = useRef(new Animated.Value(0)).current
  useEffect(() => {
    glow.setValue(1)
    Animated.timing(glow, {
      toValue: 0, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true,
    }).start()
  }, [count, glow])

  return (
    <View style={s.fill}>
      <Svg width={STAGE} height={STAGE} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="45%" r="50%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={0.28} />
            <Stop offset="0.6" stopColor={colors.primary} stopOpacity={0.08} />
            <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={STAGE / 2} cy={STAGE * 0.45} r={STAGE / 2} fill="url(#halo)" />
        {field.map((st, i) => (
          <Circle key={i} cx={st.x} cy={st.y} r={st.r} fill={colors.secondary} opacity={st.o} />
        ))}
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[
          s.pulse,
          {
            backgroundColor: alpha(colors.primary, 0.18),
            opacity: glow,
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.05] }) }],
          },
        ]}
      />

      <TasbihBeads size={STAGE * 0.9} perLap={perLap} inLap={inLap} complete={done} />
    </View>
  )
}

/* ── load ───────────────────────────────────────────────────────────────── */

const carrier = require('../../assets/tasbih/carrier.png')
const walker = require('../../assets/tasbih/walker.png')

function LoadStage({ count, target }: { count: number; target: number }) {
  const { colors } = useTokens()
  const progress = Math.min(1, target > 0 ? count / target : 0)

  const p = useRef(new Animated.Value(progress)).current
  useEffect(() => {
    Animated.timing(p, {
      toValue: progress, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start()
  }, [progress, p])

  // A small step forward on every tap.
  const step = useRef(new Animated.Value(0)).current
  useEffect(() => {
    step.setValue(1)
    Animated.timing(step, { toValue: 0, duration: 260, useNativeDriver: true }).start()
  }, [count, step])

  // The burden stays until the last stretch, then gives way to the walker.
  const carrierOpacity = p.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 0.85, 0] })
  const walkerOpacity = p.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0, 0.15, 1] })
  const lift = p.interpolate({ inputRange: [0, 1], outputRange: [6, 0] })
  const nudge = step.interpolate({ inputRange: [0, 1], outputRange: [0, -4] })

  return (
    <View style={s.fill}>
      <View style={[s.ground, { backgroundColor: alpha(colors.textSecondary, 0.18) }]} />

      <Animated.Image
        source={carrier}
        resizeMode="contain"
        style={[s.figure, { opacity: carrierOpacity, transform: [{ translateY: lift }, { translateX: nudge }] }]}
      />
      <Animated.Image
        source={walker}
        resizeMode="contain"
        style={[s.figure, s.walker, { opacity: walkerOpacity, transform: [{ translateX: nudge }] }]}
      />

      <View style={[s.track, { backgroundColor: alpha(colors.textSecondary, 0.15) }]}>
        <Animated.View
          style={[
            s.trackFill,
            {
              backgroundColor: progress >= 1 ? colors.success : colors.secondary,
              transform: [{ scaleX: p }],
            },
          ]}
        />
      </View>
    </View>
  )
}

// Keep Image referenced so bundlers do not strip the import in some setups.
void Image

/* ── count ring ─────────────────────────────────────────────────────────── */

const RING = 132
const STROKE = 8

interface RingProps {
  count: number
  target: number
  done: boolean
}

/** What is still to say, inside a ring that starts full and empties with each bead. */
export function CountRing({ count, target, done }: RingProps) {
  const { colors } = useTokens()
  const r = (RING - STROKE) / 2
  const circ = 2 * Math.PI * r
  const left = Math.max(0, target - count)
  const progress = Math.min(1, target > 0 ? left / target : 0)
  const tint = done ? colors.success : colors.primary

  return (
    <View style={s.ring}>
      <Svg width={RING} height={RING} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={RING / 2} cy={RING / 2} r={r}
          stroke={alpha(colors.textSecondary, 0.15)} strokeWidth={STROKE} fill="none"
        />
        <Circle
          cx={RING / 2} cy={RING / 2} r={r}
          stroke={tint} strokeWidth={STROKE} fill="none" strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={circ * (1 - progress)}
        />
      </Svg>
      <View style={s.ringCentre} pointerEvents="none">
        <Text style={[s.count, { color: done ? colors.success : colors.textPrimary }]}>
          {toArabicNum(left)}
        </Text>
        <Text style={[s.target, { color: colors.textSecondary }]}>فاضل</Text>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  stage: { width: STAGE, height: STAGE, alignSelf: 'center' },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pulse: {
    position: 'absolute',
    width: STAGE * 0.75,
    height: STAGE * 0.75,
    borderRadius: STAGE,
  },

  ground: { position: 'absolute', bottom: 34, left: 20, right: 20, height: 2, borderRadius: 1 },
  figure: { position: 'absolute', bottom: 34, width: STAGE * 0.78, height: STAGE * 0.78 },
  walker: { width: STAGE * 0.6, height: STAGE * 0.8 },
  track: {
    position: 'absolute', bottom: 10, left: 40, right: 40, height: 6,
    borderRadius: 3, overflow: 'hidden',
  },
  trackFill: { ...StyleSheet.absoluteFill, borderRadius: 3, transformOrigin: 'left' },

  ring: { width: RING, height: RING, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  ringCentre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 38, fontWeight: '800', lineHeight: 46 },
  target: { fontSize: 13, lineHeight: 18 },
})
