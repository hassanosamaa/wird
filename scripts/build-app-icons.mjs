import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

/**
 * Draws the app's icons.
 *
 * Written by hand rather than exported from a drawing program because the mark
 * is already defined in code — `Crescent` in src/components/Icons.tsx — and an
 * icon traced from it by eye would drift away from the thing it is meant to
 * match. The shape here is that path's own geometry, scaled up.
 *
 * There is no image library on this machine, so the PNGs are assembled from
 * their chunks. That is less work than it sounds: a PNG is a header, one
 * zlib-compressed block of rows, and an end marker.
 */
const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(PROJECT, 'assets')

// ── the palette, taken from the dark theme in src/theme/tokens.ts ───────────
const BACKGROUND = [0x07, 0x07, 0x08]
/** The gold runs light at the top and deep at the bottom, as metal does. */
const GOLD_TOP = [0xe7, 0xc9, 0x63]
const GOLD_BOTTOM = [0xd4, 0xaf, 0x37]

/**
 * The crescent, as `Crescent` defines it in a 100×100 box.
 *
 * Its path is two arcs: an outer one of radius 44 from (64,8) to (64,92), and
 * an inner one back again. Both chords are 84 long, so the outer circle's
 * centre sits sqrt(44² − 42²) to the left of the chord, and the inner arc's
 * stated radius of 36 is smaller than its own half-chord — which SVG resolves
 * by growing it until it fits, landing it at 42 about the chord's midpoint.
 *
 * So the shape is one circle with another taken out of it, and that is all
 * the rasteriser below needs to know.
 */
const OUTER = { x: 64 - Math.sqrt(44 * 44 - 42 * 42), y: 50, r: 44 }
const INNER = { x: 64, y: 50, r: 42 }

/** The four-pointed star beside it, as the same path gives it. */
const STAR = [
  [78, 30], [81.2, 38.4], [90, 41.6], [81.2, 44.8],
  [78, 53], [74.8, 44.8], [66, 41.6], [74.8, 38.4],
]

// ── geometry ────────────────────────────────────────────────────────────────

function insideCircle(x, y, c) {
  const dx = x - c.x
  const dy = y - c.y
  return dx * dx + dy * dy <= c.r * c.r
}

/** Even-odd test against the star's outline. */
function insidePolygon(x, y, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    const straddles = yi > y !== yj > y
    if (straddles && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function inMark(x, y) {
  if (insideCircle(x, y, OUTER) && !insideCircle(x, y, INNER)) return true
  return insidePolygon(x, y, STAR)
}

// ── drawing ─────────────────────────────────────────────────────────────────

/**
 * One icon.
 *
 * `scale` is how much of the canvas the mark takes up, and `opaque` decides
 * whether the dark background is painted in or left clear — Android composes
 * the adaptive icon's foreground over a colour of its own, and painting one
 * underneath would show as a square behind the circle it masks to.
 *
 * Every pixel is sampled on a 4×4 grid and the hits averaged, which is what
 * keeps the curve from going to staircases.
 */
function draw(size, { scale, opaque }) {
  const SAMPLES = 4
  const rgba = Buffer.alloc(size * size * 4)

  // The mark is drawn in its own 100-wide space and placed in the middle.
  const span = size * scale
  const origin = (size - span) / 2
  const toMark = (pixel) => ((pixel - origin) / span) * 100

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const mx = toMark(x + (sx + 0.5) / SAMPLES)
          const my = toMark(y + (sy + 0.5) / SAMPLES)
          if (inMark(mx, my)) hits++
        }
      }
      const coverage = hits / (SAMPLES * SAMPLES)

      // Gold graded down the height of the mark itself, not of the canvas,
      // so the same shape shades alike at every size.
      const t = Math.min(1, Math.max(0, (y - origin) / span))
      const gold = [0, 1, 2].map((i) =>
        Math.round(GOLD_TOP[i] + (GOLD_BOTTOM[i] - GOLD_TOP[i]) * t)
      )

      const at = (y * size + x) * 4
      if (opaque) {
        // Laid over the dark background, so the edges blend into it rather
        // than into whatever happens to be behind the icon.
        for (let i = 0; i < 3; i++) {
          rgba[at + i] = Math.round(BACKGROUND[i] + (gold[i] - BACKGROUND[i]) * coverage)
        }
        rgba[at + 3] = 0xff
      } else {
        for (let i = 0; i < 3; i++) rgba[at + i] = gold[i]
        rgba[at + 3] = Math.round(coverage * 255)
      }
    }
  }
  return rgba
}

// ── the PNG container ───────────────────────────────────────────────────────

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function toPng(rgba, size) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8    // bits per channel
  header[9] = 6    // truecolour with alpha
  header[10] = 0   // deflate
  header[11] = 0   // adaptive filtering
  header[12] = 0   // no interlace

  // Each row carries a leading filter byte; 0 means the bytes stand as they are.
  const rows = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    const from = y * size * 4
    rows[y * (size * 4 + 1)] = 0
    rgba.copy(rows, y * (size * 4 + 1) + 1, from, from + size * 4)
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ── what gets written ───────────────────────────────────────────────────────

const ICONS = [
  {
    file: 'icon.png',
    size: 1024,
    scale: 0.62,
    opaque: true,
    note: 'the app icon, and what iOS uses',
  },
  {
    // Android masks this to a circle, a squircle or whatever the launcher
    // prefers, keeping only the middle two thirds. The mark is kept well
    // inside that so no mask can clip it.
    file: 'adaptive-icon.png',
    size: 1024,
    scale: 0.46,
    opaque: false,
    note: 'Android adaptive foreground, over #070708',
  },
  {
    file: 'splash-icon.png',
    size: 1024,
    scale: 0.52,
    opaque: false,
    note: 'the splash screen mark',
  },
  {
    file: 'notification-icon.png',
    size: 192,
    scale: 0.6,
    opaque: false,
    note: 'Android notification badge',
  },
  {
    file: 'play-store-icon.png',
    size: 512,
    scale: 0.62,
    opaque: true,
    note: 'for the Play Console listing — upload by hand',
  },
]

fs.mkdirSync(OUT_DIR, { recursive: true })

for (const icon of ICONS) {
  const png = toPng(draw(icon.size, icon), icon.size)
  fs.writeFileSync(path.join(OUT_DIR, icon.file), png)
  console.log(
    icon.file.padEnd(24),
    `${icon.size}×${icon.size}`.padStart(9),
    `${Math.round(png.length / 1024)}KB`.padStart(7),
    ' ' + icon.note
  )
}
