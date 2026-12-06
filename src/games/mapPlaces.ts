/**
 * Where each gate stands on the games map (assets/games/game-map.jpg,
 * 672 × 1600): its medallion, as a share of the picture's width and height,
 * and the band of the picture that is its place — drawn large behind its
 * levels. The picture runs from the Quran island at its foot, past the
 * tajweed rocks, up to the final challenge under the two mosques at its top.
 */
export const MAP_W = 672
export const MAP_H = 1600

export interface MapPlace {
  /** The medallion, 0–1 across and down the picture. */
  spot: { x: number; y: number }
  /** The band of the picture behind the gate's levels, in its pixels, centred across on `cx`. */
  band: { top: number; bottom: number; cx: number } | null
}

/** In the order of GATES. */
export const MAP_PLACES: MapPlace[] = [
  { spot: { x: 0.53, y: 0.855 }, band: { top: 1250, bottom: 1600, cx: 360 } }, // جزيرة القرآن
  { spot: { x: 0.42, y: 0.735 }, band: { top: 1060, bottom: 1270, cx: 300 } }, // باب التجويد
  { spot: { x: 0.62, y: 0.625 }, band: { top: 880, bottom: 1090, cx: 400 } }, // الأنبياء
  { spot: { x: 0.44, y: 0.51 }, band: { top: 720, bottom: 930, cx: 330 } }, // السيرة
  { spot: { x: 0.52, y: 0.385 }, band: { top: 520, bottom: 720, cx: 350 } }, // الحديث
  { spot: { x: 0.45, y: 0.26 }, band: { top: 320, bottom: 510, cx: 330 } }, // العبادات
  { spot: { x: 0.75, y: 0.09 }, band: { top: 0, bottom: 300, cx: 470 } }, // التحدّي الأخير
]
