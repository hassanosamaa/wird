/**
 * Copies an mp4 or m4a with its index (moov) at the front, so a phone starts
 * playing without fetching the end of the file first. The sound and picture
 * are copied byte for byte; only the places the index points at are shifted.
 * The copy is read back and checked against the original.
 */
import { open } from 'node:fs/promises'
import path from 'node:path'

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

/** The index as written, the length in seconds and the size in bytes. */
export async function indexFirst(from, to) {
  const file = path.basename(from)
  const src = await open(from, 'r')
  const out = await open(to, 'w+')
  try {
    const boxes = await topBoxes(src)
    const ftyp = boxes.find((b) => b.type === 'ftyp')
    const moovBox = boxes.find((b) => b.type === 'moov')
    const mdat = boxes.find((b) => b.type === 'mdat')
    if (!ftyp || !moovBox || !mdat) throw new Error(`${file}: مش ملف كامل`)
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
    return { moov, seconds: Math.round(seconds), bytes: at }
  } finally {
    await src.close()
    await out.close()
  }
}
