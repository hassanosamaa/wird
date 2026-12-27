/**
 * The prophets' cards, from the pictures in «assets/قصص الانبياء».
 *
 * Two files each: the whole picture, and `<name>-glass.png`, the same picture
 * small and blurred, which the card lays under its words as frosted glass:
 * clear at the top and thickening down the card, so it has no edge.
 * Blurring here rather than on the phone keeps the page scrolling on a cheap
 * one. The glass is held to a depth white words can be read on.
 *
 *   node scripts/build-prophet-art.cjs
 */
const Jimp = require('jimp-compact')
const path = require('node:path')

const SRC = path.join(__dirname, '../assets/قصص الانبياء')
const OUT = path.join(__dirname, '../assets/prophets')
const W = 720
const H = 960
/** The glass is all blur, so a few pixels hold it. */
const GLASS_W = 108
const GLASS_H = 144
const BLUR = 4
/** The brightest the glass may be (0–255), for white words on it. */
const LIGHT = 88
/** Down the card: where the glass begins, where it is at its thickest, and how thick that is. */
const CLEAR = 0.4
const FULL = 0.68
const THICK = 0.9

const FILES = {
  'ادم': 'adam', 'نوح': 'nuh', 'صالح': 'salih', 'ابراهيم': 'ibrahim', 'يوسف': 'yusuf', 'لوط': 'lut',
  'ايوب': 'ayyub', 'سليمان': 'sulayman', 'موسي': 'musa', 'يونس': 'yunus', 'عيسي': 'isa',
}

async function build([from, to]) {
  const picture = await Jimp.read(path.join(SRC, `${from}.jpeg`))
  const glass = picture.clone().resize(GLASS_W, GLASS_H).blur(BLUR)
  const { data } = glass.bitmap
  for (let i = 0; i < data.length; i += 4) {
    const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    const k = Math.min(1, LIGHT / light)
    for (let c = 0; c < 3; c++) data[i + c] *= k
    const y = Math.floor(i / 4 / GLASS_W) / (GLASS_H - 1)
    const t = Math.min(1, Math.max(0, (y - CLEAR) / (FULL - CLEAR)))
    data[i + 3] = 255 * THICK * t * t * (3 - 2 * t)
  }
  await picture.resize(W, H).quality(82).writeAsync(path.join(OUT, `${to}.jpg`))
  await glass.rgba(true).writeAsync(path.join(OUT, `${to}-glass.png`))
}

Promise.all(Object.entries(FILES).map(build)).then(() => console.log('built', Object.keys(FILES).length))
