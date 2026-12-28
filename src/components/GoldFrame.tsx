import React from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { FOG_GOLD } from '@/components/ui/FogScope'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/**
 * A picture's gilt frame: a plain metal rim on its edge. Laid over the picture
 * at its exact size; `lit` brightens the rim, for the one that is playing.
 */
export const GoldFrame = React.memo(function GoldFrame({ width, height, radius, lit = false }: {
  width: number; height: number; radius: number; lit?: boolean
}) {
  const rim = lit ? 2.5 : 1.5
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
    </Svg>
  )
})

/** The gold drawn on a page's own ground — edges, and the `line`s joining a map's points: bright on the dark, deep on the light. */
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
    </View>
  )
})
