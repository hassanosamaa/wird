import React from 'react'
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import type { SectionKey } from '@/sunan'
import { GARDEN as C } from '@/theme/garden'

/**
 * One plant of the garden. Every section grows its own kind — lavender for
 * sleep, an olive tree for prayer, a palm for fasting — and it stands taller
 * the more its sunnah is done. Stage 0 is a seed waiting in the earth.
 */
export const Plant = React.memo(function Plant({
  kind, stage, size = 52,
}: { kind: SectionKey; stage: 0 | 1 | 2 | 3; size?: number }) {
  const k = [0, 0.66, 0.84, 1][stage]
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 50 60">
      <Ellipse cx={25} cy={54} rx={17} ry={4.6} fill={C.soilDark} />
      <Ellipse cx={25} cy={52.8} rx={16} ry={3.8} fill={C.soil} />
      {stage === 0 ? (
        <Ellipse cx={25} cy={51.6} rx={2.6} ry={1.8} fill={C.seed} />
      ) : (
        // Grown up from the ground, not from the middle.
        <G transform={`translate(25 52) scale(${k})`}>{DRAW[kind]}</G>
      )}
    </Svg>
  )
})

const leaves = (
  <>
    <Path d="M0 -6 C-8 -8 -11 -14 -11 -18 C-5 -17 -1 -13 0 -6Z" fill={C.leaf} />
    <Path d="M0 -10 C7 -12 10 -17 10 -21 C4 -20 1 -16 0 -10Z" fill={C.leafDark} />
  </>
)

const PETALS = [0, 45, 90, 135, 180, 225, 270, 315]

const DRAW: Record<SectionKey, React.ReactNode> = {
  // Lavender: three spikes.
  sleep: (
    <>
      {[[-8, -34], [0, -42], [8, -34]].map(([x, top], i) => (
        <G key={i}>
          <Path d={`M0 0 Q${x * 0.4} ${top / 2} ${x} ${top + 14}`} stroke={C.stem} strokeWidth={1.6} fill="none" />
          {[0, 4, 8, 12].map((d) => (
            <Ellipse key={d} cx={x} cy={top + 14 - d} rx={3.4 - d * 0.14} ry={2.5} fill={d % 8 ? C.lavenderDark : C.lavender} />
          ))}
        </G>
      ))}
    </>
  ),
  // An olive tree.
  prayer: (
    <>
      <Path d="M-2.4 0 C-1.6 -8 -2 -12 -4 -18 L4 -18 C2 -12 1.8 -8 2.6 0Z" fill={C.trunk} />
      <Circle cx={-8} cy={-23} r={8.5} fill={C.leafDark} />
      <Circle cx={8} cy={-23} r={8.5} fill={C.leafDark} />
      <Circle cx={0} cy={-31} r={11} fill={C.leaf} />
      <Circle cx={-7} cy={-25} r={1.7} fill={C.olive} />
      <Circle cx={6} cy={-22} r={1.7} fill={C.olive} />
      <Circle cx={2} cy={-34} r={1.7} fill={C.olive} />
    </>
  ),
  // A date palm.
  fasting: (
    <>
      <Path d="M-2.2 0 C-1 -10 -1.4 -20 0 -30 L2.6 -30 C1.6 -20 2 -10 2.6 0Z" fill={C.trunk} />
      <Path d="M1 -30 C-6 -38 -14 -36 -18 -28 C-11 -32 -5 -31 1 -30Z" fill={C.leaf} />
      <Path d="M1 -30 C8 -38 16 -36 19 -28 C13 -32 7 -31 1 -30Z" fill={C.leaf} />
      <Path d="M1 -30 C-3 -40 -9 -44 -14 -42 C-8 -39 -3 -35 1 -30Z" fill={C.leafDark} />
      <Path d="M1 -30 C5 -40 11 -44 16 -42 C10 -39 5 -35 1 -30Z" fill={C.leafDark} />
      <Path d="M1 -30 C-1 -38 0 -44 2 -47 C4 -42 3 -36 1 -30Z" fill={C.leaf} />
      <Circle cx={-3} cy={-26} r={2} fill={C.date} />
      <Circle cx={5} cy={-26} r={2} fill={C.date} />
      <Circle cx={1} cy={-24.5} r={2} fill={C.date} />
    </>
  ),
  // A sunflower.
  travel: (
    <>
      <Path d="M0 0 L0 -28" stroke={C.stem} strokeWidth={2.2} />
      {leaves}
      {PETALS.map((r) => (
        <Ellipse key={r} cx={0} cy={-42} rx={3} ry={5.4} fill={C.sun} transform={`rotate(${r} 0 -34)`} />
      ))}
      <Circle cx={0} cy={-34} r={5} fill={C.sunHeart} />
    </>
  ),
  // Ears of wheat.
  food: (
    <>
      {[-14, 0, 14].map((lean) => (
        <G key={lean} transform={`rotate(${lean})`}>
          <Path d="M0 0 L0 -40" stroke={C.wheat} strokeWidth={1.5} />
          {[-24, -29, -34, -39].map((y) => (
            <G key={y}>
              <Ellipse cx={-2.4} cy={y} rx={1.7} ry={3.2} fill={C.wheat} transform={`rotate(-24 -2.4 ${y})`} />
              <Ellipse cx={2.4} cy={y} rx={1.7} ry={3.2} fill={C.olive} transform={`rotate(24 2.4 ${y})`} />
            </G>
          ))}
          <Ellipse cx={0} cy={-43} rx={1.6} ry={3.2} fill={C.wheat} />
        </G>
      ))}
    </>
  ),
  // A daisy.
  dhikr: (
    <>
      <Path d="M0 0 L0 -28" stroke={C.stem} strokeWidth={1.8} />
      {leaves}
      {PETALS.map((r) => (
        <Ellipse key={r} cx={0} cy={-41} rx={2.7} ry={5} fill={C.petal} transform={`rotate(${r} 0 -34)`} />
      ))}
      <Circle cx={0} cy={-34} r={3.6} fill={C.sun} />
    </>
  ),
  // A tulip.
  misc: (
    <>
      <Path d="M0 0 L0 -28" stroke={C.stem} strokeWidth={2} />
      {leaves}
      <Path d="M-8 -42 C-9 -32 -5 -27 0 -27 C5 -27 9 -32 8 -42 L4 -37 L0 -44 L-4 -37Z" fill={C.tulip} />
      <Path d="M-3.4 -37 L0 -44 L3.4 -37 C3.4 -31 1.6 -28 0 -27 C-1.6 -28 -3.4 -31 -3.4 -37Z" fill={C.tulipDark} />
    </>
  ),
}
