import React from 'react'
import { I18nManager, StyleSheet, View } from 'react-native'
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { FOG_GOLD } from '@/components/ui/FogScope'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** How far in from the edge the fine line runs, and the room each corner's ornament takes of it. */
const INSET = 7
const CORNER = 22

/** The top-left ornament: the line's own corner, a second one inside it ending in two curls, and a leaf. */
const CURLS =
  'M4 14 V7 Q4 4 7 4 H14 q3.2 0 3.2 2.8 q0 2 -2 2 q-1.5 0 -1.5 -1.4 '
  + 'M4 14 q0 3.2 2.8 3.2 q2 0 2 -2 q0 -1.5 -1.4 -1.5 '
  + 'M7 7 q4.4 .4 5 5 q-4.6 -.6 -5 -5'
const ORNAMENT = `M0 22 V13 Q0 0 13 0 H22 ${CURLS}`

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

/** A row's gilt edge, smaller than a picture's: how far in its fine line runs, and its curls' size. */
const EDGE = 5
const CURL = 15
const CORNERS = [
  { top: EDGE, start: EDGE }, { top: EDGE, end: EDGE }, { bottom: EDGE, start: EDGE }, { bottom: EDGE, end: EDGE },
] as const

/** The gold a gilt edge is drawn in on a page's own ground: bright on the dark, deep on the light. */
export function useGiltInk() {
  const { colors, isDark } = useTokens()
  return isDark
    ? { rim: FOG_GOLD.mid, lit: FOG_GOLD.light, line: FOG_GOLD.line }
    : { rim: FOG_GOLD.deep, lit: colors.primary, line: alpha(FOG_GOLD.deep, 0.5) }
}

/**
 * The same frame for a card that sizes itself — a row of a list: it fills the
 * card it is laid in, whatever its height, so nothing waits to be measured.
 * `lit` is for today's.
 */
export const GiltEdge = React.memo(function GiltEdge({ radius, lit = false }: { radius: number; lit?: boolean }) {
  const ink = useGiltInk()
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: lit ? 2 : 1.2, borderColor: lit ? ink.lit : ink.rim }]} />
      <View style={[s.line, { borderRadius: radius - EDGE, borderColor: ink.line }]} />
      {CORNERS.map((at, i) => {
        // Drawn for the top left; a drawing does not turn with the page's direction, so it is turned here.
        const onRight = ('start' in at) === I18nManager.isRTL
        return (
          <View key={i} style={[s.curl, at, { transform: [{ scaleX: onRight ? -1 : 1 }, { scaleY: 'bottom' in at ? -1 : 1 }] }]}>
            <Svg width={CURL} height={CURL} viewBox="0 0 20 20">
              <Path d={CURLS} fill="none" stroke={ink.rim} strokeWidth={1.3} strokeLinecap="round" />
            </Svg>
          </View>
        )
      })}
    </View>
  )
})

const s = StyleSheet.create({
  line: { position: 'absolute', top: EDGE, bottom: EDGE, start: EDGE, end: EDGE, borderWidth: StyleSheet.hairlineWidth },
  curl: { position: 'absolute' },
})
