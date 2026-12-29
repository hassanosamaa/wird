/**
 * The pictures on the «الحبيب… كأنك تراه» card, from «assets/habib.jpg».
 *
 * The Kaaba and the houses of Makkah are cut out of it, in two layers the card
 * moves apart: the land (habib-card.png), clear where its sky was, and the sky
 * alone (habib-sky.png), carried on down behind the hills so no second skyline
 * shows as they slide. Both fade away toward the card's words, and the fade is
 * in the pictures themselves, as in build-journey-art.cjs.
 *
 *   node scripts/build-habib-art.cjs
 */
const Jimp = require('jimp-compact')
const path = require('node:path')

const SRC = path.join(__dirname, '../assets/habib.jpg')
const LAND = path.join(__dirname, '../assets/habib-card.png')
const SKY = path.join(__dirname, '../assets/habib-sky.png')
/** The cut, in the original's pixels, and the size it is kept at. */
const CUT = { x: 90, y: 180, w: 840, h: 480 }
const W = 672
const H = 384
/** Across the cut: whole up to here, and gone by there. */
const WHOLE = 0.48
const GONE = 0.85
/** The top of the hills, as [across, down] in the kept size, traced by hand. */
const SKYLINE = [
  [0, 56], [22, 68], [42, 60], [75, 76], [105, 80], [130, 67], [150, 72], [172, 62], [205, 53], [228, 53],
  [262, 70], [300, 82], [325, 80], [352, 92], [380, 83], [410, 90], [440, 99], [462, 95], [480, 100],
  [510, 98], [535, 88], [560, 83], [610, 87], [640, 45], [671, 35],
]
/** The skyline is melted over this many pixels, so its cut is never seen. */
const SOFT = 7
/** How much larger HabibScene.tsx draws the sky. */
const SKY_SCALE = 1.2

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
const fadeAt = (across) => 1 - smooth((across - WHOLE) / (GONE - WHOLE))
const skyline = (x) => {
  const i = Math.max(1, SKYLINE.findIndex(([at]) => at >= x))
  const [[x0, y0], [x1, y1]] = [SKYLINE[i - 1], SKYLINE[i]]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}

async function main() {
  const art = (await Jimp.read(SRC)).crop(CUT.x, CUT.y, CUT.w, CUT.h).resize(W, H, Jimp.RESIZE_BICUBIC)
  const land = art.clone()
  const sky = art.clone()
  const from = art.bitmap.data
  for (let x = 0; x < W; x++) {
    const across = x / (W - 1)
    const fade = fadeAt(across)
    // The card draws the sky larger about its middle: its fade is set where that lands.
    const skyFade = fadeAt(0.5 + (across - 0.5) * SKY_SCALE)
    const top = skyline(x)
    const last = Math.max(0, Math.floor(top - SOFT - 4))
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4
      land.bitmap.data[i + 3] = 255 * fade * smooth((y - top + SOFT) / SOFT)
      // Below the hills' line, the sky seen just above it, turned over.
      const j = ((y <= last ? y : Math.max(0, last - ((y - last) % (last + 1)))) * W + x) * 4
      for (let c = 0; c < 3; c++) sky.bitmap.data[i + c] = from[j + c]
      // Gone a little under the line, and sooner where the land itself is
      // fading, or the two would show through each other there.
      const under = (1 - smooth((y - top - 12) / 16)) * (1 - (1 - skyFade) * smooth((y - top + 24) / 30))
      sky.bitmap.data[i + 3] = 255 * skyFade * under
    }
  }
  // Only the top of the sky is ever seen.
  sky.crop(0, 0, W, 160)
  await land.rgba(true).deflateLevel(9).writeAsync(LAND)
  await sky.rgba(true).deflateLevel(9).writeAsync(SKY)
  if (process.argv[2]) {
    // A look at the two at the ends of their travel, over the dark card.
    const sheet = new Jimp(W, H * 2, 0x2a2116ff)
    sheet.composite(sky, 0, 0).composite(land, 0, 0)
    sheet.composite(sky, -20, H).composite(land, 12, H + 4)
    await sheet.writeAsync(process.argv[2])
  }
}

main().then(() => console.log('built', path.basename(LAND), path.basename(SKY)))
