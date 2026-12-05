import React from 'react'
import { Text, View } from 'react-native'
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { Icon, type IconName } from '@/components/Icons'
import type { MedalDef, MedalGlyph } from '@/store/points'
import type { Glyph } from '@/achievements/tracks'

/** Each metal's light and its shade; tier 0 is the medal not yet won. */
const METAL = [
  { hi: '#8D8A84', lo: '#3E3B36', ink: '#2A2824', rim: '#5E5A53' },
  { hi: '#F2B98A', lo: '#8C5326', ink: '#4A2A10', rim: '#6E3F18' },
  { hi: '#FAFBFC', lo: '#8E969E', ink: '#3A4148', rim: '#6B737B' },
  { hi: '#FFEAA8', lo: '#B8892B', ink: '#4A3510', rim: '#8A6418' },
  // Elite: deep green struck with gold, past the three metals.
  { hi: '#6FD3B4', lo: '#0E4B3C', ink: '#FFE6A0', rim: '#D9B45A' },
]

/** The picture in the middle: the app's own icons where it has one. */
const GLYPH: Record<MedalGlyph, Glyph> = {
  book: { app: 'mushaf' },
  palm: { ion: 'leaf' },
  crescent: { app: 'moon' },
  pen: { ion: 'pencil' },
  mosque: { app: 'mosque' },
  star: { ion: 'star' },
  read: { app: 'read' },
  beads: { app: 'beads' },
  memorize: { app: 'memorize' },
  flame: { ion: 'flame' },
}

/**
 * One medal: a ribbon in its own colour, and a disc of bronze, silver or
 * gold by its tier — grey and dim while it is still to be won.
 */
export function Medal({
  def, ribbon: ribbonOwn, glyph: glyphOwn, tier, elite = 0, size = 56,
}: {
  def?: MedalDef
  ribbon?: string
  glyph?: Glyph
  /** 0 not won, 1 bronze, 2 silver, 3 gold, 4 elite. */
  tier: number
  /** The elite level, written on the medal from the second on. */
  elite?: number
  size?: number
}) {
  const m = METAL[Math.max(0, Math.min(4, tier))]
  const W = size
  const H = size * 1.28
  const r = size / 2
  const cy = H - r
  const id = `medal-${Math.min(4, tier)}`
  const ribbon = tier > 0 ? (ribbonOwn ?? def?.ribbon ?? '#B8892B') : '#4A4741'
  const g: Glyph = glyphOwn ?? (def ? GLYPH[def.glyph] : { ion: 'star' })
  const glyphSize = Math.round(size * 0.42)

  return (
    <View style={{ width: W, height: H, opacity: tier > 0 ? 1 : 0.55 }}>
      <Svg width={W} height={H}>
        <Defs>
          <RadialGradient id={id} cx="38%" cy="32%" r="75%">
            <Stop offset="0" stopColor={m.hi} />
            <Stop offset="1" stopColor={m.lo} />
          </RadialGradient>
        </Defs>
        {/* The ribbon: two bands meeting behind the disc, notched at the top. */}
        <Path d={`M ${W * 0.12} 0 L ${W * 0.38} 0 L ${W * 0.62} ${cy} L ${W * 0.36} ${cy} Z`} fill={ribbon} />
        <Path d={`M ${W * 0.88} 0 L ${W * 0.62} 0 L ${W * 0.38} ${cy} L ${W * 0.64} ${cy} Z`} fill={ribbon} opacity={0.82} />
        <Circle cx={r} cy={cy} r={r - 1} fill={`url(#${id})`} stroke={m.rim} strokeWidth={1.5} />
        <Circle cx={r} cy={cy} r={r * 0.76} fill="none" stroke={m.hi} strokeOpacity={0.7} strokeWidth={1} strokeDasharray="2 2" />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: cy - r, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {g.app ? <Icon name={g.app} size={glyphSize} color={m.ink} /> : <Ionicons name={g.ion ?? 'star'} size={glyphSize} color={m.ink} />}
      </View>
      {elite > 1 ? (
        <View style={{ position: 'absolute', end: -2, bottom: 0, minWidth: size * 0.36, height: size * 0.36, borderRadius: size * 0.18, backgroundColor: '#D9B45A', borderWidth: 1.5, borderColor: '#0E4B3C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }}>
          <Text style={{ color: '#0E4B3C', fontSize: Math.max(8, size * 0.2), fontWeight: '900' }}>{String(elite).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])}</Text>
        </View>
      ) : null}
    </View>
  )
}
