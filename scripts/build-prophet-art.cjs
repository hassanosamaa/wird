/**
 * The prophets' cards, from the posters in «assets/قصص الانبياء».
 *
 * Each poster has its name written on its lower part, and the app writes the
 * name itself (a lesson may tell of more than one prophet). So only the scene
 * above the writing is kept, melting into the poster's own dark foot colour,
 * which leaves a quiet ground for the app's words.
 *
 *   node scripts/build-prophet-art.cjs
 */
const Jimp = require('jimp-compact')
const path = require('node:path')

const SRC = path.join(__dirname, '../assets/قصص الانبياء')
const OUT = path.join(__dirname, '../assets/prophets')
const W = 864
const H = 1000
/** Where the scene ends — above the highest writing — and where it starts to melt. */
const END = 670
const MELT = 400

const FILES = {
  'ادم': 'adam', 'نوح': 'nuh', 'صالح': 'salih', 'ابراهيم': 'ibrahim', 'يوسف': 'yusuf', 'لوط': 'lut',
  'ايوب': 'ayyub', 'سليمان': 'sulayman', 'موسي': 'musa', 'يونس': 'yunus', 'عيسي': 'isa',
}

async function build([from, to]) {
  const poster = await Jimp.read(path.join(SRC, `${from}.jpeg`))
  const { data, width, height } = poster.bitmap
  // The foot's colour, taken dark enough for white words on every one.
  const foot = [0, 0, 0]
  for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) foot[c] += data[((height - 6) * width + x) * 4 + c] / width
  const light = 0.299 * foot[0] + 0.587 * foot[1] + 0.114 * foot[2]
  const ground = foot.map((v) => v * Math.min(1, 34 / light))

  const card = new Jimp(W, H)
  const out = card.bitmap.data
  for (let y = 0; y < H; y++) {
    const t = Math.min(1, Math.max(0, (y - MELT) / (END - MELT)))
    const k = t * t * (3 - 2 * t)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      for (let c = 0; c < 3; c++) out[i + c] = k === 1 ? ground[c] : data[i + c] * (1 - k) + ground[c] * k
      out[i + 3] = 255
    }
  }
  await card.quality(82).writeAsync(path.join(OUT, `${to}.jpg`))
}

Promise.all(Object.entries(FILES).map(build)).then(() => console.log('built', Object.keys(FILES).length))
