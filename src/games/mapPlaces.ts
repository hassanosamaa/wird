/**
 * Where each gate stands on the games map (assets/games/game-map.jpg,
 * 704 × 1520): its medallion, as a share of the picture's width and height,
 * and the band of the picture that is its place — drawn large behind its
 * levels. The picture runs from the Quran island at its foot up to the
 * final challenge under the two mosques at its top.
 *
 * The tajweed gate has no place in this picture yet: it keeps the old map
 * behind its levels, and its medallion sits on the sea.
 */
export const MAP_W = 704
export const MAP_H = 1520

export interface MapPlace {
  /** The medallion, 0–1 across and down the picture. */
  spot: { x: number; y: number }
  /** The band of the picture behind the gate's levels, in its pixels, centred across on `cx`. */
  band: { top: number; bottom: number; cx: number } | null
}

export const MAP_PLACES: MapPlace[] = [
  { spot: { x: 0.5, y: 0.86 }, band: { top: 1180, bottom: 1520, cx: 350 } },
  { spot: { x: 0.45, y: 0.665 }, band: { top: 880, bottom: 1180, cx: 340 } },
  { spot: { x: 0.47, y: 0.52 }, band: { top: 680, bottom: 900, cx: 330 } },
  { spot: { x: 0.5, y: 0.39 }, band: { top: 490, bottom: 700, cx: 360 } },
  { spot: { x: 0.45, y: 0.255 }, band: { top: 280, bottom: 490, cx: 320 } },
  { spot: { x: 0.68, y: 0.1 }, band: { top: 0, bottom: 280, cx: 480 } },
  { spot: { x: 0.16, y: 0.94 }, band: null },
]
