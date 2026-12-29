/**
 * Gets the seerah recordings ready for R2:
 *
 *   node scripts/build-seerah-audio.mjs          assets/سيره   → r2/seerah/audio/NN.m4a
 *   node scripts/build-seerah-audio.mjs habib    assets/الحبيب → r2/habib/audio/NN.m4a
 *
 * The sound is copied byte for byte. Only the file's index (moov) moves, from
 * the end to the front, so a phone starts playing without fetching the end of
 * the file first; the places the index points at are shifted to match.
 * Every file written is read back and checked against its original.
 * Upload the folder's files to the same path on R2: seerah/audio/
 * (src/seerahAudio.ts) or habib/audio/ (src/habibAudio.ts).
 *
 * «الحبيب» is listed in assets/habib-episodes.json, and only episodes not in it
 * are readied; to ready one again, take its line out. The list is copied to
 * r2/habib/episodes.json, which the app reads, so a new episode shows with no
 * update: upload it to habib/ after the recordings. To correct a title, change
 * it in assets/habib-episodes.json, run this again and upload the list.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { indexFirst } from './mp4-index-first.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SERIES = { seerah: 'سيره', habib: 'الحبيب' }
const series = process.argv[2] ?? 'seerah'
if (!Object.hasOwn(SERIES, series)) throw new Error(`مفيش سلسلة اسمها ${series}`)
const FROM = path.join(ROOT, 'assets', SERIES[series])
const TO = path.join(ROOT, 'r2', series, 'audio')
/** The episode's number, where a file's name says it in words. */
const UNITS = ['الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة']
const ORDINALS = new Map([['الأولى', 1], ['العاشرة', 10]])
UNITS.forEach((u, i) => ORDINALS.set(u, i + 2))
;['الحادية', ...UNITS].forEach((u, i) => {
  for (const ten of ['عشرة', 'عشر']) ORDINALS.set(`${u} ${ten}`, i + 11)
  for (const ten of ['العشرون', 'العشرين']) ORDINALS.set(`${u} و${ten}`, i + 21).set(ten, 20)
  for (const ten of ['الثلاثون', 'الثلاثين']) ORDINALS.set(`${u} و${ten}`, i + 31).set(ten, 30)
})

function episodeOf(name) {
  // The whole of it up to the title, so «الثانية عشرة» is not taken for the second.
  const said = /الحلقة\s+([^_:|]+)/.exec(name)?.[1].trim() ?? ''
  return Number(/^\d+/.exec(said)?.[0]) || ORDINALS.get(said.replace(/\s+/g, ' ')) || 0
}

/** The title written inside the recording, after «الحلقة كذا:»; a file's name may be cut short. */
function titleIn(moov) {
  const at = moov.indexOf(Buffer.from([0xa9, 0x6e, 0x61, 0x6d]))
  if (at < 0 || moov.toString('latin1', at + 8, at + 12) !== 'data') return ''
  const whole = moov.toString('utf8', at + 20, at + 4 + moov.readUInt32BE(at + 4))
  return whole.slice(whole.indexOf(':') + 1).replace(/صلى الله عليه وسلم/g, 'ﷺ').trim().replace(/\.$/, '')
}

async function build(name) {
  const n = episodeOf(name)
  if (!n) throw new Error(`مفيش رقم حلقة في اسم الملف: ${name}`)
  const file = `${String(n).padStart(2, '0')}.m4a`
  const { moov, seconds, bytes } = await indexFirst(path.join(FROM, name), path.join(TO, file))
  return { file, title: titleIn(moov), seconds, bytes }
}

const LIST = path.join(ROOT, 'assets', 'habib-episodes.json')
const listed = series === 'habib' ? JSON.parse(await readFile(LIST, 'utf8')) : []
const isListed = (name) => listed.some((e) => e.file === String(episodeOf(name)).padStart(2, '0'))

await mkdir(TO, { recursive: true })
// The originals may be gone once uploaded: then there is nothing new, and the list still goes out.
const inFolder = await readdir(FROM).catch((e) => { if (e.code === 'ENOENT') return []; throw e })
const names = inFolder.filter((f) => f.endsWith('.m4a') && !isListed(f))
const done = []
// A few at a time: quicker than one by one, without choking the disk.
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let name; (name = names.shift());) done.push(await build(name))
}))
done.sort((a, b) => a.file.localeCompare(b.file))
if (new Set(done.map((d) => d.file)).size !== done.length) throw new Error('حلقتين بنفس الرقم')
for (const d of done) console.log(`${d.file}  ${d.seconds}  ${d.bytes}`)

if (series === 'habib') {
  const added = done.map(({ file, title, seconds, bytes }) => {
    if (!title) throw new Error(`${file}: مفيش عنوان جوه الملف، ضيف سطره في assets/habib-episodes.json بإيدك`)
    return { file: path.parse(file).name, title, seconds, bytes }
  })
  const list = [...listed, ...added].sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }))
  const text = `[\n${list.map((e) => `  ${JSON.stringify(e)}`).join(',\n')}\n]\n`
  await writeFile(LIST, text)
  await writeFile(path.join(ROOT, 'r2', 'habib', 'episodes.json'), text)
  for (const e of added) console.log(`جديدة: ${e.file} «${e.title}»`)
  if (!added.length) console.log('مفيش حلقات جديدة')
  console.log(`${list.length} حلقة في r2/habib/episodes.json`)
}
