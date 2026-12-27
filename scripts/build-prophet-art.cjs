/**
 * The prophets' cards, from the pictures in «assets/قصص الانبياء».
 *
 * Two files each: the whole picture, and `<name>-glass.jpg`, the same picture
 * small and blurred, which the card lays under its words as frosted glass.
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
/** The brightest the glass may be (0–255), the card's pale pane still to come over it. */
const LIGHT = 88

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
  }
  await picture.resize(W, H).quality(82).writeAsync(path.join(OUT, `${to}.jpg`))
  await glass.quality(90).writeAsync(path.join(OUT, `${to}-glass.jpg`))
}

Promise.all(Object.entries(FILES).map(build)).then(() => console.log('built', Object.keys(FILES).length))
