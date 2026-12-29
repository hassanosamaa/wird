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
import { mkdir, open, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
const CHUNK = 4 * 1024 * 1024
const HOLDERS = new Set(['trak', 'mdia', 'minf', 'stbl'])

async function read(fh, start, length) {
  const buf = Buffer.alloc(length)
  let got = 0
  while (got < length) {
    const { bytesRead } = await fh.read(buf, got, length - got, start + got)
    if (!bytesRead) throw new Error('الملف ناقص')
    got += bytesRead
  }
  return buf
}

async function topBoxes(fh) {
  const { size: end } = await fh.stat()
  const out = []
  for (let at = 0; at < end;) {
    const head = await read(fh, at, Math.min(16, end - at))
    let size = head.readUInt32BE(0)
    if (size === 1) size = Number(head.readBigUInt64BE(8))
    else if (size === 0) size = end - at
    if (size < 8 || at + size > end) throw new Error('الملف ناقص')
    out.push({ type: head.toString('latin1', 4, 8), at, size })
    at += size
  }
  return out
}

/** Calls back on each chunk-offset entry inside moov: how to read it, and how to write it. */
function eachOffset(moov, from, to, fn) {
  for (let at = from; at < to;) {
    const size = moov.readUInt32BE(at)
    const type = moov.toString('latin1', at + 4, at + 8)
    if (size < 8 || at + size > to) throw new Error(`فهرس غير مفهوم: ${type}`)
    if (HOLDERS.has(type)) eachOffset(moov, at + 8, at + size, fn)
    else if (type === 'stco' || type === 'co64') {
      const wide = type === 'co64'
      const count = moov.readUInt32BE(at + 12)
      for (let i = 0; i < count; i++) {
        const p = at + 16 + i * (wide ? 8 : 4)
        fn(wide ? Number(moov.readBigUInt64BE(p)) : moov.readUInt32BE(p),
          (v) => (wide ? moov.writeBigUInt64BE(BigInt(v), p) : moov.writeUInt32BE(v, p)))
      }
    }
    at += size
  }
}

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
  const src = await open(path.join(FROM, name), 'r')
  const out = await open(path.join(TO, file), 'w+')
  try {
    const boxes = await topBoxes(src)
    const ftyp = boxes.find((b) => b.type === 'ftyp')
    const moovBox = boxes.find((b) => b.type === 'moov')
    const mdat = boxes.find((b) => b.type === 'mdat')
    if (!ftyp || !moovBox || !mdat) throw new Error(`${file}: مش ملف m4a كامل`)
    if (boxes.some((b) => b.type === 'moof')) throw new Error(`${file}: ملف متقسّم، مش مدعوم`)

    const order = [ftyp, moovBox, ...boxes.filter((b) => b !== ftyp && b !== moovBox)]
    let at = 0
    for (const b of order) { b.to = at; at += b.size }
    const shift = mdat.to - mdat.at

    const moov = await read(src, moovBox.at, moovBox.size)
    let offsets = 0
    eachOffset(moov, 8, moov.length, (v, write) => {
      if (v < mdat.at || v >= mdat.at + mdat.size) throw new Error(`${file}: الفهرس بيشاور بره الصوت`)
      write(v + shift)
      offsets++
    })
    if (!offsets) throw new Error(`${file}: فهرس فاضي`)

    for (const b of order) {
      if (b === moovBox) { await out.write(moov, 0, moov.length, b.to); continue }
      for (let i = 0; i < b.size; i += CHUNK) {
        const buf = await read(src, b.at + i, Math.min(CHUNK, b.size - i))
        await out.write(buf, 0, buf.length, b.to + i)
      }
    }

    // Read back: the same sound, now behind its index.
    const made = await topBoxes(out)
    const sound = made.find((b) => b.type === 'mdat')
    if (made[1].type !== 'moov' || sound.size !== mdat.size) throw new Error(`${file}: الترتيب غلط`)
    for (let i = 0; i < mdat.size; i += CHUNK) {
      const len = Math.min(CHUNK, mdat.size - i)
      const [a, b] = await Promise.all([read(src, mdat.at + i, len), read(out, sound.at + i, len)])
      if (!a.equals(b)) throw new Error(`${file}: الصوت اتغيّر`)
    }

    const h = moov.indexOf('mvhd') + 4
    const seconds = moov[h] === 1
      ? Number(moov.readBigUInt64BE(h + 24)) / moov.readUInt32BE(h + 20)
      : moov.readUInt32BE(h + 16) / moov.readUInt32BE(h + 12)
    return { file, title: titleIn(moov), seconds: Math.round(seconds), bytes: at }
  } finally {
    await src.close()
    await out.close()
  }
}

const LIST = path.join(ROOT, 'assets', 'habib-episodes.json')
const listed = series === 'habib' ? JSON.parse(await readFile(LIST, 'utf8')) : []
const isListed = (name) => listed.some((e) => e.file === String(episodeOf(name)).padStart(2, '0'))

await mkdir(TO, { recursive: true })
const names = (await readdir(FROM)).filter((f) => f.endsWith('.m4a') && !isListed(f))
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
