import React, { useMemo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Defs, Ellipse, G, Line, RadialGradient, Stop } from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'

const SIZE = 300
const C = SIZE / 2
const RING = 118
/** Room under the ring for the imam bead's tassel. */
const TAIL = 70
/** The opening at the bottom of the ring, where the imam bead hangs. */
const GAP = 0.42

interface Props {
  /** Beads on the string — 33 for a full misbaha, fewer for a short count. */
  beads: number
  /** How many have been pushed along so far in this round. */
  filled: number
  onTap: () => void
  /** What sits inside the ring: the count, the dhikr. */
  children?: React.ReactNode
}

/**
 * A hand misbaha drawn bead by bead: a closed string, a spacer bead after
 * every eleven on a full one, and the long imam bead with its tassel at the
 * bottom. Each tap pushes the next bead along.
 */
export function Misbaha({ beads, filled, onTap, children }: Props) {
  const { colors } = useTokens()

  const slots = useMemo(() => {
    // A full 33 is three elevens split by two spacer beads, as in the hand.
    const kinds: ('bead' | 'spacer')[] = []
    for (let i = 0; i < beads; i++) {
      kinds.push('bead')
      if (beads === 33 && (i === 10 || i === 21)) kinds.push('spacer')
    }
    const span = Math.PI * 2 - GAP
    const step = kinds.length > 1 ? span / (kinds.length - 1) : 0
    let n = 0
    return kinds.map((kind, k) => {
      const a = Math.PI / 2 + GAP / 2 + k * step
      const index = kind === 'bead' ? n++ : -1
      return { kind, index, x: C + RING * Math.cos(a), y: C + RING * Math.sin(a) }
    })
  }, [beads])

  const slotCount = slots.length
  // Just short of touching, the way beads sit on a string.
  const r = Math.max(7, Math.min(15, (Math.PI * RING) / slotCount - 0.6))

  return (
    <Pressable onPress={onTap} style={s.wrap} accessibilityRole="button" accessibilityLabel="سبّح">
      <Svg width={SIZE} height={SIZE + TAIL}>
        <Defs>
          <RadialGradient id="done" cx="35%" cy="30%" r="70%">
            <Stop offset="0" stopColor={colors.textOnPrimary} stopOpacity="0.55" />
            <Stop offset="0.35" stopColor={colors.primary} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0.75" />
          </RadialGradient>
          <RadialGradient id="todo" cx="35%" cy="30%" r="70%">
            <Stop offset="0" stopColor={colors.textPrimary} stopOpacity="0.35" />
            <Stop offset="0.4" stopColor={colors.secondary} stopOpacity="0.55" />
            <Stop offset="1" stopColor={colors.secondary} stopOpacity="0.35" />
          </RadialGradient>
        </Defs>

        {/* The string */}
        <Circle cx={C} cy={C} r={RING} stroke={colors.borderStrong} strokeWidth={1.5} fill="none" />

        {/* The imam bead and its tassel */}
        <G>
          <Line x1={C} y1={C + RING} x2={C} y2={C + RING + 22} stroke={colors.borderStrong} strokeWidth={1.5} />
          {[-10, -5, 0, 5, 10].map((dx) => (
            <Line
              key={dx}
              x1={C}
              y1={C + RING + 40}
              x2={C + dx}
              y2={C + RING + TAIL - 4}
              stroke={colors.secondary}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          ))}
          <Ellipse cx={C} cy={C + RING + 28} rx={r * 0.75} ry={r * 1.35} fill="url(#done)" />
        </G>

        {slots.map((sl, k) => {
          if (sl.kind === 'spacer') {
            return <Circle key={k} cx={sl.x} cy={sl.y} r={r * 0.55} fill={colors.borderStrong} />
          }
          const isDone = sl.index < filled
          const isLast = sl.index === filled - 1
          return (
            <Circle
              key={k}
              cx={sl.x}
              cy={sl.y}
              r={isLast ? r * 1.18 : r}
              fill={isDone ? 'url(#done)' : 'url(#todo)'}
              stroke={isLast ? colors.primary : 'none'}
              strokeWidth={isLast ? 2 : 0}
            />
          )
        })}
      </Svg>
      <View style={s.center} pointerEvents="none">
        {children}
      </View>
    </Pressable>
  )
}

const s = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE + TAIL, alignSelf: 'center' },
  center: {
    position: 'absolute',
    top: C - RING + 30,
    height: (RING - 30) * 2,
    start: C - RING + 30,
    width: (RING - 30) * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
