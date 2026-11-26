import React, { useEffect } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg'
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useTokens } from '@/theme/ThemeProvider'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

/** Beads in the pool. They run round: one leaving at the tassel comes back at the far end. */
const POOL = 13
/** Slots from the tassel side (−) to the far end (+); the ring sits on slot 0. */
const FIRST = -3
const HEIGHT = 230

interface Props {
  /** Every bead pushed so far — drives the slide. */
  count: number
  onTap: () => void
  /** Horizontal padding of the page it sits in, so the string fits inside it. */
  inset?: number
}

/**
 * A string of beads drawn across the screen, the way a misbaha hangs from the
 * hand: the beads still to say on one side, rising, the ones said on the
 * other, falling toward the imam bead and its tassel. The bead being said
 * sits in a ring in the middle; each tap slides the whole string one along.
 */
export function BeadString({ count, onTap, inset = 0 }: Props) {
  const { colors } = useTokens()
  const { width } = useWindowDimensions()
  const W = Math.min(width - inset, 520)

  const offset = useSharedValue(count)
  const pop = useSharedValue(0)

  const last = React.useRef(count)
  useEffect(() => {
    const back = count < last.current
    last.current = count
    // Starting over snaps back rather than spinning the string in reverse.
    if (back) { offset.value = count; return }
    offset.value = withTiming(count, { duration: 260, easing: Easing.out(Easing.cubic) })
    if (count > 0) {
      pop.value = 0
      pop.value = withSequence(
        withTiming(1, { duration: 120 }),
        withTiming(2, { duration: 520 }),
      )
    }
  }, [count, offset, pop])

  const geo = { W, cx: W * 0.5, cy: HEIGHT * 0.52, gap: W * 0.105 }
  const tassel = place(FIRST - 0.6, geo)

  const plusStyle = useAnimatedStyle(() => ({
    opacity: pop.value <= 1 ? pop.value : 2 - pop.value,
    transform: [{ translateY: -14 * pop.value }],
  }))

  return (
    <Pressable onPressIn={onTap} accessibilityRole="button" accessibilityLabel="سبّح" style={s.wrap}>
      <Svg width={W} height={HEIGHT}>
        <Defs>
          <RadialGradient id="bead" cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <Stop offset="0.28" stopColor={colors.primaryLight} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="1" />
          </RadialGradient>
          <RadialGradient id="imam" cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" />
            <Stop offset="0.3" stopColor={colors.warning} stopOpacity="0.85" />
            <Stop offset="1" stopColor={colors.warning} stopOpacity="1" />
          </RadialGradient>
        </Defs>

        {/* The string itself, under the beads. */}
        <Path
          d={stringPath(geo)}
          stroke={colors.borderStrong}
          strokeWidth={1.5}
          fill="none"
        />

        {/* The ring the bead being said sits in. */}
        <Circle cx={geo.cx} cy={geo.cy} r={34} stroke={colors.borderControl} strokeWidth={1} fill="none" opacity={0.7} />
        <Circle cx={geo.cx} cy={geo.cy} r={44} stroke={colors.borderStrong} strokeWidth={1} fill="none" opacity={0.45} strokeDasharray="60 18" />

        {/* The tassel and the imam bead, fixed at the end of the string. */}
        <G>
          {Array.from({ length: 9 }, (_, i) => (
            <Line
              key={i}
              x1={tassel.x}
              y1={tassel.y + 12}
              x2={tassel.x - 12 + i * 3}
              y2={tassel.y + 70}
              stroke={colors.warning}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          ))}
          <Circle cx={tassel.x} cy={tassel.y + 14} r={5} fill={colors.warning} />
          <Circle cx={tassel.x} cy={tassel.y} r={17} fill="url(#imam)" />
        </G>

        {Array.from({ length: POOL }, (_, k) => (
          <Bead key={k} k={k} offset={offset} geo={geo} />
        ))}
      </Svg>

      <Animated.View pointerEvents="none" style={[s.plus, { left: geo.cx + 26, top: geo.cy - 56 }, plusStyle]}>
        <Text style={[s.plusTxt, { color: colors.warning }]}>+١</Text>
      </Animated.View>
    </Pressable>
  )
}

interface Geo { W: number; cx: number; cy: number; gap: number }

/** Where slot `t` falls: flat-ish toward the tassel, rising toward the far end. */
function place(t: number, g: Geo) {
  'worklet'
  const x = g.cx + t * g.gap
  const rise = t > 0 ? t * t * 4.2 : -t * t * 1.4
  return { x, y: g.cy - rise }
}

function stringPath(g: Geo) {
  const pts: string[] = []
  for (let t = FIRST - 0.6; t <= POOL + FIRST; t += 0.25) {
    const p = place(t, g)
    pts.push(`${pts.length ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
  }
  return pts.join(' ')
}

function Bead({ k, offset, geo }: { k: number; offset: SharedValue<number>; geo: Geo }) {
  const props = useAnimatedProps(() => {
    // The pool runs round: slots FIRST .. FIRST+POOL, wrapping.
    const raw = (((k + offset.value) % POOL) + POOL) % POOL
    // Said beads move toward the tassel, at the negative slots.
    const t = FIRST + POOL - 1 - raw
    const p = place(t, geo)
    const near = Math.max(0, 1 - Math.abs(t))
    const r = 15 + 8 * near
    // Fade at both ends of the string, where beads come and go.
    const fadeIn = Math.min(1, Math.max(0, (FIRST + POOL - 1.2 - t) / 1.2))
    const fadeOut = Math.min(1, Math.max(0, (t - FIRST + 0.2) / 0.9))
    return { cx: p.x, cy: p.y, r, opacity: Math.min(fadeIn, fadeOut) }
  })
  return <AnimatedCircle animatedProps={props} fill="url(#bead)" />
}

const s = StyleSheet.create({
  wrap: { alignSelf: 'center', height: HEIGHT },
  plus: { position: 'absolute' },
  plusTxt: { fontSize: 18, fontWeight: '800' },
})

/** The count under the beads: big, with the goal under it. */
export function BeadCount({ value, goal, done }: { value: string; goal: string; done: boolean }) {
  const { colors } = useTokens()
  return (
    <View style={[c.ring, { borderColor: done ? colors.success : colors.borderControl }]}>
      <Text style={[c.num, { color: done ? colors.success : colors.textPrimary }]}>{value}</Text>
      <Text style={[c.goal, { color: colors.textSecondary }]}>فاضل من {goal}</Text>
    </View>
  )
}

const c = StyleSheet.create({
  ring: {
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  num: { fontSize: 44, fontWeight: '800', lineHeight: 52 },
  goal: { fontSize: 13, fontWeight: '600' },
})
