import React from 'react'
import { Image, PixelRatio, StyleSheet, View } from 'react-native'

const PAGE = require('../../assets/bgPage.png')
/** The picture's own size, and how much of its head and foot holds the ornaments. */
const ART = { width: 1080, height: 1350, cap: 180 }
const MIDDLE = ART.height - ART.cap * 2
/** The picture's outermost rows, bare paper above and below the frame. */
const EDGE = 6
/** Past this many repeats the middle stretches instead of repeating further. */
const MAX_TILES = 31

/**
 * The gold-framed paper of a book's page. The picture's head and foot keep
 * their proportions, so the corners are never stretched; only the plain middle
 * repeats, every other one turned over so the paper's shading runs on without
 * a seam. Bare paper runs on under the phone's own bars, `bleedTop` and
 * `bleedBottom` past the frame.
 */
export const PaperFrame = React.memo(function PaperFrame({ width, height, bleedTop = 0, bleedBottom = 0 }: {
  width: number
  /** The frame's own height, the bleeds not counted. */
  height: number
  bleedTop?: number
  bleedBottom?: number
}) {
  if (!width || !height) return null
  const px = PixelRatio.roundToNearestPixel
  const cap = px((ART.cap * width) / ART.width)
  const middle = height - cap * 2
  const natural = (MIDDLE * width) / ART.width
  // An odd count, so the last one ends where the foot begins.
  const tiles = Math.min(MAX_TILES, Math.max(1, Math.round((middle / natural - 1) / 2) * 2 + 1))
  const edge = (i: number) => bleedTop + cap + px((middle * i) / tiles)

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {bleedTop ? <Slice width={width} top={0} height={bleedTop} from={0} to={EDGE} /> : null}
      <Slice width={width} top={bleedTop} height={cap} from={0} to={ART.cap} />
      {Array.from({ length: tiles }, (_, i) => (
        <Slice
          key={i}
          width={width}
          top={edge(i)}
          height={edge(i + 1) - edge(i)}
          from={ART.cap}
          to={ART.height - ART.cap}
          flip={i % 2 === 1}
        />
      ))}
      <Slice width={width} top={edge(tiles)} height={bleedTop + height - edge(tiles)} from={ART.height - ART.cap} to={ART.height} />
      {bleedBottom ? (
        <Slice width={width} top={bleedTop + height} height={bleedBottom} from={ART.height - EDGE} to={ART.height} />
      ) : null}
    </View>
  )
})

/** The rows `from`–`to` of the picture, set into a strip of the sheet. */
function Slice({ width, top, height, from, to, flip = false }: {
  width: number; top: number; height: number; from: number; to: number; flip?: boolean
}) {
  const scale = height / (to - from)
  return (
    <View style={[s.slice, { width, top, height }, flip && s.flip]}>
      <Image
        source={PAGE}
        fadeDuration={0}
        resizeMode="stretch"
        style={[s.art, { width, height: ART.height * scale, top: -from * scale }]}
      />
    </View>
  )
}

const s = StyleSheet.create({
  slice: { position: 'absolute', start: 0, overflow: 'hidden' },
  flip: { transform: [{ scaleY: -1 }] },
  art: { position: 'absolute', start: 0 },
})
