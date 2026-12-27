/**
 * The picture on «سنة اليوم», from «assets/سنه النبي.jpg».
 *
 * The lantern and the mushaf are cut out of it, and the cut fades away toward
 * the card's words. The fade is in the picture itself, so it melts into the
 * card's own ground in every theme.
 *
 *   node scripts/build-sunnah-art.cjs
 */
const Jimp = require('jimp-compact')
const path = require('node:path')

const SRC = path.join(__dirname, '../assets/سنه النبي.jpg')
const OUT = path.join(__dirname, '../assets/sunnah-card.png')
/** The cut, in the original's pixels, and the size it is kept at. */
const CUT = { x: 0, y: 490, side: 590 }
const SIZE = 460
/** Across the cut: whole up to here, and gone by there. */
const WHOLE = 0.3
const GONE = 0.95

async function main() {
  const art = await Jimp.read(SRC)
  art.crop(CUT.x, CUT.y, CUT.side, CUT.side).resize(SIZE, SIZE)
  const { data } = art.bitmap
  for (let i = 0; i < data.length; i += 4) {
    const x = ((i / 4) % SIZE) / (SIZE - 1)
    const t = Math.min(1, Math.max(0, (x - WHOLE) / (GONE - WHOLE)))
    data[i + 3] = 255 * (1 - t * t * (3 - 2 * t))
  }
  await art.rgba(true).deflateLevel(9).writeAsync(OUT)
}

main().then(() => console.log('built', path.basename(OUT)))
