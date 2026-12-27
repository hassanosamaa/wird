import React from 'react'
import { StyleSheet } from 'react-native'
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { FOG_GOLD } from '@/components/ui/FogScope'

/** How far in from the edge the fine line runs, and the room each corner's ornament takes of it. */
const INSET = 7
const CORNER = 22

/** The top-left ornament: the line's own corner, a second one inside it ending in two curls, and a leaf. */
const ORNAMENT =
  'M0 22 V13 Q0 0 13 0 H22 '
  + 'M4 14 V7 Q4 4 7 4 H14 q3.2 0 3.2 2.8 q0 2 -2 2 q-1.5 0 -1.5 -1.4 '
  + 'M4 14 q0 3.2 2.8 3.2 q2 0 2 -2 q0 -1.5 -1.4 -1.5 '
  + 'M7 7 q4.4 .4 5 5 q-4.6 -.6 -5 -5'

/**
 * A picture's gilt frame: a metal rim on its edge, and inside it a fine line
 * with an ornament in each corner. Laid over the picture at its exact size;
 * `lit` brightens the rim, for the one that is playing.
 */
export const GoldFrame = React.memo(function GoldFrame({ width, height, radius, lit = false }: {
  width: number; height: number; radius: number; lit?: boolean
}) {
  const rim = lit ? 2.5 : 1.5
  const right = width - INSET
  const foot = height - INSET
  const a = INSET + CORNER
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lit ? FOG_GOLD.light : FOG_GOLD.mid} />
          <Stop offset="0.5" stopColor={lit ? FOG_GOLD.mid : FOG_GOLD.deep} />
          <Stop offset="1" stopColor={lit ? FOG_GOLD.light : FOG_GOLD.mid} />
        </LinearGradient>
      </Defs>
      <Rect
        x={rim / 2} y={rim / 2} width={width - rim} height={height - rim}
        rx={radius - rim / 2} fill="none" stroke="url(#rim)" strokeWidth={rim}
      />
      <G fill="none" stroke={FOG_GOLD.line} strokeWidth={0.8}>
        <Path d={`M${a} ${INSET} H${width - a} M${a} ${foot} H${width - a} M${INSET} ${a} V${height - a} M${right} ${a} V${height - a}`} />
      </G>
      <G fill="none" stroke={FOG_GOLD.mid} strokeWidth={0.8} strokeLinecap="round">
        <Path d={ORNAMENT} transform={`translate(${INSET} ${INSET})`} />
        <Path d={ORNAMENT} transform={`translate(${right} ${INSET}) scale(-1 1)`} />
        <Path d={ORNAMENT} transform={`translate(${INSET} ${foot}) scale(1 -1)`} />
        <Path d={ORNAMENT} transform={`translate(${right} ${foot}) scale(-1 -1)`} />
      </G>
    </Svg>
  )
})
