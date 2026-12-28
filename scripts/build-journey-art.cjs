/**
 * The picture on the «رحلتي إلى الله» card, from «assets/رحلتى الي الله 2.jpeg».
 *
 * The walker and the mosque at the head of his road are cut out of it, and the
 * cut fades away toward the card's words.
 * The fade is in the picture itself, as in build-sunnah-art.cjs.
 * The cover of the journeys' pages is the whole picture, made lighter to carry.
 *
 *   node scripts/build-journey-art.cjs
 */
const Jimp = require('jimp-compact')
const path = require('node:path')

const SRC = path.join(__dirname, '../assets/رحلتى الي الله 2.jpeg')
const OUT = path.join(__dirname, '../assets/journey-card.png')
const COVER = path.join(__dirname, '../assets/journey-cover.jpg')
/** The cut, in the original's pixels, and the size it is kept at. */
const CUT = { x: 300, y: 240, w: 724, h: 414 }
const W = 672
const H = 384
/** Across the cut: whole up to here, and gone by there. */
const WHOLE = 0.48
const GONE = 0.85

async function main() {
  const art = await Jimp.read(SRC)
  await art.clone().quality(88).writeAsync(COVER)
  art.crop(CUT.x, CUT.y, CUT.w, CUT.h).resize(W, H, Jimp.RESIZE_BICUBIC)
  const { data } = art.bitmap
  for (let i = 0; i < data.length; i += 4) {
    const x = ((i / 4) % W) / (W - 1)
    const t = Math.min(1, Math.max(0, (x - WHOLE) / (GONE - WHOLE)))
    data[i + 3] = 255 * (1 - t * t * (3 - 2 * t))
  }
  await art.rgba(true).deflateLevel(9).writeAsync(OUT)
}

main().then(() => console.log('built', path.basename(OUT), path.basename(COVER)))
