import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { G, Path } from 'react-native-svg'
import { SURAH_NAMES } from '@/api'
import ART from '@/data/madani-ornaments.json'
import { ayahCountOf } from '@/memorizeMap'
import { useTokens } from '@/theme/ThemeProvider'

// The drawings are in assets/madani, and come here through
// scripts/build-madani-ornaments.py. Each is one path, inked by the theme.

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The corner and the edge are both drawn to a border 100 thick, 400 long. */
const THICK = 100
const LONG = 400

/** The border round a page. The edge is repeated a whole number of times. */
export const MadaniFrame = React.memo(function MadaniFrame({ width, height, thick }: {
  width: number
  height: number
  thick: number
}) {
  const { colors } = useTokens()
  const ink = colors.quranOrnament
  const k = thick / THICK
  const arm = LONG * k

  /** Edges laid along +x from the origin, their outer side up. */
  const side = (length: number) => {
    const free = length - arm * 2
    if (free <= 0) return null
    const n = Math.max(1, Math.round(free / arm))
    const sx = free / n / LONG
    return Array.from({ length: n }, (_, i) => (
      <Path key={i} d={ART.edge} fill={ink} fillRule="evenodd" transform={`matrix(${sx} 0 0 ${k} ${arm + i * LONG * sx} 0)`} />
    ))
  }

  return (
    <Svg width={width} height={height} pointerEvents="none">
      <G>{side(width)}</G>
      <G transform={`matrix(1 0 0 -1 0 ${height})`}>{side(width)}</G>
      <G transform="matrix(0 1 1 0 0 0)">{side(height)}</G>
      <G transform={`matrix(0 1 -1 0 ${width} 0)`}>{side(height)}</G>
      {/* Drawn as the top right one; the others are its reflections. */}
      {[
        `matrix(${k} 0 0 ${k} ${width - arm} 0)`,
        `matrix(${-k} 0 0 ${k} ${arm} 0)`,
        `matrix(${k} 0 0 ${-k} ${width - arm} ${height})`,
        `matrix(${-k} 0 0 ${-k} ${arm} ${height})`,
      ].map((m) => <Path key={m} d={ART.corner} fill={ink} fillRule="evenodd" transform={m} />)}
    </Svg>
  )
})

/** A surah's name in its frame, as wide as the lines under it. */
export const SurahBanner = React.memo(function SurahBanner({ surah, width, slot }: {
  surah: number
  width: number
  slot: number
}) {
  const { colors, typography } = useTokens()
  // Ten to one as drawn; a little either way passes unseen.
  const height = Math.min(slot * 0.96, width * 0.115)
  return (
    <View style={[s.center, { width, height }]}>
      <Svg style={StyleSheet.absoluteFill} width={width} height={height} viewBox="0 0 2000 200" preserveAspectRatio="none">
        <Path d={ART.surah} fill={colors.quranOrnament} fillRule="evenodd" />
      </Svg>
      <Text
        allowFontScaling={false}
        style={{ fontFamily: typography.arabicQuran, color: colors.quranText, fontSize: height * 0.56, lineHeight: height }}
      >
        سورة {SURAH_NAMES[surah]}
      </Text>
    </View>
  )
})

/** The opening frame's own shape, and the openings in it, as parts of it. */
const OPENING = 2400 / 1400
const PLATE = { top: 240 / 2400, height: 136 / 2400 }
const WINDOW = { top: 452 / 2400, height: 1496 / 2400, side: 188 / 1400, width: 1024 / 1400 }

/** The size the opening frame takes in a space, and the room for words in it. */
export function openingBox(width: number, height: number) {
  // It gives a little to fill the page, but not so much that it looks pulled.
  const shape = Math.min(OPENING * 1.1, Math.max(OPENING * 0.88, height / width))
  const w = Math.min(width, height / shape)
  const h = w * shape
  return { width: w, height: h, room: w * WINDOW.width - 16, space: h * WINDOW.height - 16 }
}

/** The illuminated frame of the first two pages, with the words inside it. */
export function OpeningFrame({ surah, width, height, children }: {
  surah: number
  width: number
  height: number
  children: React.ReactNode
}) {
  const { colors, typography } = useTokens()
  const plate = height * PLATE.height
  const name = {
    fontFamily: typography.arabicQuran, color: colors.quranText, fontSize: plate * 0.58, lineHeight: plate,
  }
  return (
    <View style={{ width, height }}>
      <OpeningArt width={width} height={height} ink={colors.quranOrnament} />
      <View style={[s.plate, { top: height * PLATE.top, height: plate }]}>
        <Text allowFontScaling={false} style={name}>سورة {SURAH_NAMES[surah]}</Text>
      </View>
      <View style={[s.plate, { bottom: height * PLATE.top, height: plate }]}>
        <Text allowFontScaling={false} style={{ color: colors.quranText, fontSize: plate * 0.38 }}>
          آياتها {toArabicNum(ayahCountOf(surah))}
        </Text>
      </View>
      <View
        style={[s.window, {
          top: height * WINDOW.top, height: height * WINDOW.height,
          start: width * WINDOW.side, width: width * WINDOW.width,
        }]}
      >
        {children}
      </View>
    </View>
  )
}

const OpeningArt = React.memo(function OpeningArt({ width, height, ink }: { width: number; height: number; ink: string }) {
  // A third of a megabyte: read when one of the two pages is.
  const { frame } = require('../data/madani-opening.json') as { frame: string }
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" width={width} height={height} viewBox="0 0 1400 2400" preserveAspectRatio="none">
      <Path d={frame} fill={ink} fillRule="evenodd" />
    </Svg>
  )
})

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  plate: { position: 'absolute', start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  window: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
})
