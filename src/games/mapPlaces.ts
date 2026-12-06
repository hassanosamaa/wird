/**
 * The games map (assets/games/game-map.jpg), 672 × 1600, cut into its seven
 * places so each can be shown the width of the phone, with a road of its
 * thirty levels laid under it — sand, or the sea under the Quran island.
 *
 * Bands run top to bottom as the picture does, the final challenge first;
 * `gate` is the gate whose levels are on the road under that band. The
 * colours are the band's edges, for the fade where a road meets them.
 */
export const MAP_W = 672
export const MAP_H = 1600

export interface MapBand {
  gate: number
  /** Rows of the picture, in its pixels. */
  top: number
  bottom: number
  /** The road under it: sand, or the sea. */
  road: 'sand' | 'sea'
  /** The colour along its top and bottom edge. */
  topEdge: string
  bottomEdge: string
}

export const MAP_BANDS: MapBand[] = [
  { gate: 6, top: 0, bottom: 300, road: 'sand', topEdge: '#A3A8BD', bottomEdge: '#906A4E' },
  { gate: 5, top: 300, bottom: 500, road: 'sand', topEdge: '#8E684D', bottomEdge: '#D49D61' },
  { gate: 4, top: 500, bottom: 720, road: 'sand', topEdge: '#D29A5F', bottomEdge: '#C49969' },
  { gate: 3, top: 720, bottom: 910, road: 'sand', topEdge: '#BB8B5B', bottomEdge: '#BC9264' },
  { gate: 2, top: 910, bottom: 1080, road: 'sand', topEdge: '#BB9063', bottomEdge: '#7F5F42' },
  { gate: 1, top: 1080, bottom: 1250, road: 'sand', topEdge: '#8B6848', bottomEdge: '#BD9970' },
  { gate: 0, top: 1250, bottom: 1600, road: 'sea', topEdge: '#BEA480', bottomEdge: '#1F4960' },
]

/** The sand and the sea the roads are laid on, cut from the same picture. */
export const ROAD_SAND = require('../../assets/games/map-sand.jpg')
export const ROAD_SEA = require('../../assets/games/map-sea.jpg')
