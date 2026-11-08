// ─────────────────────────────────────────────────────────────────────────────
// The whole Quran on the device — text, tajweed colouring and tafsir.
//
// The reader already keeps whatever has been read before, in AsyncStorage,
// one entry per request. That is enough to reopen a surah on the train and no
// more: it only ever holds what has already been opened once with a
// connection. This puts the entire book down in one go, ahead of time.
//
// It arrives as three requests, not six thousand. alquran.cloud will serve a
// whole edition at `/quran/{edition}`, so the text, the tajweed markup and the
// tafsir are three downloads of a few megabytes each, which are then split
// into one file per surah so that opening one does not mean parsing all of it.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import type { QuranAyah, QuranJuzAyah, QuranSurah } from '@/quranApi'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

const FOLDER = 'quran-offline'
const BASE = 'https://api.alquran.cloud/v1'

/**
 * Bumped whenever the shape written here changes.
 *
 * A download from an older version is treated as absent rather than read, so
 * a changed layout cannot be half-read by new code.
 */
const VERSION = 1

export type PartKey = 'text' | 'tajweed' | 'tafsir'

export interface Part {
  key: PartKey
  edition: string
  label: string
  /** Roughly what it weighs, for showing a size before anything is fetched. */
  approxBytes: number
}

export const PARTS: Part[] = [
  { key: 'text', edition: 'quran-uthmani', label: 'نص المصحف', approxBytes: 2_109_200 },
  { key: 'tajweed', edition: 'quran-tajweed', label: 'ألوان التجويد', approxBytes: 2_488_551 },
  { key: 'tafsir', edition: 'ar.muyassar', label: 'التفسير الميسّر', approxBytes: 3_249_863 },
]

export const APPROX_TOTAL_BYTES = PARTS.reduce((sum, p) => sum + p.approxBytes, 0)

interface Manifest {
  version: number
  savedAt: number
  /**
   * What the files actually weigh, added up as they were written.
   *
   * Measured here rather than asked of the folder afterwards, because a
   * directory's reported size does not dependably count what is inside its
   * subfolders, and everything here is in one.
   */
  bytes: number
  /**
   * The surahs each juz touches.
   *
   * Written down at download time so that reading a juz means opening the two
   * or three surahs it covers, rather than all of them to find out which.
   */
  juz: Record<number, number[]>
}

// ── where things live ────────────────────────────────────────────────────────

function root(): Directory {
  const dir = new Directory(Paths.document, FOLDER)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

function partDir(key: PartKey | 'raw'): Directory {
  const dir = new Directory(root(), key)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

function surahFile(key: PartKey, surahId: number): File {
  return new File(new Directory(root(), key), `${surahId}.json`)
}

function manifestFile(): File {
  return new File(root(), 'manifest.json')
}

/**
 * The manifest, read once and kept.
 *
 * Every read from the offline copy begins by asking whether there is one, and
 * that question is answered by this file. Left to go to disk each time it
 * would be a synchronous read on every verse whose tafsir is opened, so it is
 * held in memory and dropped only when the download changes underneath it.
 */
let manifestMemo: { value: Manifest | null } | null = null

function readManifest(): Manifest | null {
  if (manifestMemo) return manifestMemo.value
  if (!canStoreFiles()) {
    manifestMemo = { value: null }
    return null
  }
  let value: Manifest | null = null
  try {
    const file = manifestFile()
    if (file.exists) {
      const parsed = JSON.parse(file.textSync()) as Manifest
      if (parsed.version === VERSION) value = parsed
    }
  } catch {
    value = null
  }
  manifestMemo = { value }
  return value
}

function forgetManifest(): void {
  manifestMemo = null
}

// ── what is here ─────────────────────────────────────────────────────────────

export interface OfflineState {
  /** Everything is down and usable. */
  ready: boolean
  /** When it finished, or null if it never did. */
  savedAt: number | null
  bytes: number
}

export function offlineState(): OfflineState {
  const manifest = readManifest()
  if (!manifest) return { ready: false, savedAt: null, bytes: 0 }
  return { ready: true, savedAt: manifest.savedAt, bytes: manifest.bytes }
}

export function isOfflineReady(): boolean {
  return readManifest() != null
}

export function usedBytes(): number {
  return readManifest()?.bytes ?? 0
}

export function removeOfflineQuran(): void {
  forgetManifest()
  try {
    const dir = new Directory(Paths.document, FOLDER)
    if (dir.exists) dir.delete()
  } catch {
    // Nothing there, or the OS refused; either way there is nothing to undo.
  }
}

// ── getting it ───────────────────────────────────────────────────────────────

export interface DownloadProgress {
  /** 0–1 across the whole job. */
  fraction: number
  /** The part being worked on now, for showing what is happening. */
  label: string
  bytes: number
  totalBytes: number
}

export interface DownloadHandle {
  promise: Promise<void>
  cancel: () => void
}

/** The share of the job given to fetching, the rest being the splitting up. */
const FETCH_SHARE = 0.9

/**
 * A surah as the whole-Quran endpoint gives it.
 *
 * It leaves out `numberOfAyahs`, which the per-surah endpoint does send and
 * which `QuranSurah` promises, so it is counted back in below rather than
 * being left undefined for whoever reads this next.
 */
interface RawSurah {
  number: number
  name: string
  englishName: string
  englishNameTranslation: string
  numberOfAyahs?: number
  revelationType: QuranSurah['revelationType']
  ayahs: QuranAyah[]
}

/**
 * Fetches the whole Quran and lays it out on the device.
 *
 * Each edition is streamed to a file first and only then parsed, so that three
 * megabytes of JSON never has to sit in a string alongside the objects made
 * from it. The raw downloads are thrown away once split.
 *
 * Anything already here is replaced. Cancelling leaves the folder without a
 * manifest, which reads as "not downloaded" and is cleaned up on the next try.
 */
export function downloadOfflineQuran(
  onProgress?: (progress: DownloadProgress) => void
): DownloadHandle {
  const controller = new AbortController()

  const promise = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)

    // Start from nothing. A half-finished attempt left behind would otherwise
    // mix surahs from two downloads together.
    removeOfflineQuran()
    root()

    const juz: Record<number, Set<number>> = {}
    let fetched = 0
    let stored = 0

    const report = (fraction: number, label: string, bytes: number) => {
      onProgress?.({
        fraction: Math.max(0, Math.min(1, fraction)),
        label,
        bytes,
        totalBytes: APPROX_TOTAL_BYTES,
      })
    }

    for (let i = 0; i < PARTS.length; i++) {
      const part = PARTS[i]
      if (controller.signal.aborted) throw new Error('cancelled')

      // ── fetch ──────────────────────────────────────────────────────────
      const raw = new File(partDir('raw'), `${part.key}.json`)
      const before = fetched

      await File.downloadFileAsync(`${BASE}/quran/${part.edition}`, raw, {
        idempotent: true,
        signal: controller.signal,
        onProgress: ({ bytesWritten }) => {
          fetched = before + bytesWritten
          report(
            (fetched / APPROX_TOTAL_BYTES) * FETCH_SHARE,
            'تنزيل ' + part.label,
            fetched
          )
        },
      })

      if (raw.size < 1024) {
        throw new Error('تعذّر تنزيل ' + part.label)
      }
      fetched = before + raw.size

      // ── split ──────────────────────────────────────────────────────────
      if (controller.signal.aborted) throw new Error('cancelled')
      const parsed = JSON.parse(await raw.text()) as { data?: { surahs?: RawSurah[] } }
      const surahs = parsed.data?.surahs ?? []
      if (surahs.length !== 114) {
        throw new Error('وصل ' + part.label + ' ناقصًا')
      }

      const target = partDir(part.key)
      for (let s = 0; s < surahs.length; s++) {
        const surah = surahs[s]

        if (part.key === 'text') {
          // Kept whole: the reader wants the surah's name and counts as well
          // as its verses, and this is the copy those come from.
          const complete: QuranSurah = {
            ...surah,
            numberOfAyahs: surah.numberOfAyahs ?? surah.ayahs.length,
          }
          stored += await writeJson(target, surah.number, complete)
          for (const ayah of surah.ayahs) {
            ;(juz[ayah.juz] ??= new Set()).add(surah.number)
          }
        } else if (part.key === 'tajweed') {
          // Only the markup, under both numbers it gets asked for: within the
          // surah by the reader, and globally by the juz view.
          const byAyah = surah.ayahs.map((a) => ({
            n: a.numberInSurah,
            g: a.number,
            t: a.text.replace(/^﻿/u, ''),
          }))
          stored += await writeJson(target, surah.number, byAyah)
        } else {
          const byAyah: Record<number, string> = {}
          for (const ayah of surah.ayahs) {
            byAyah[ayah.numberInSurah] = ayah.text.replace(/^﻿/u, '').trim()
          }
          stored += await writeJson(target, surah.number, byAyah)
        }

        if (s % 10 === 0 || s === surahs.length - 1) {
          const done = (i + (s + 1) / surahs.length) / PARTS.length
          report(
            FETCH_SHARE + done * (1 - FETCH_SHARE),
            'ترتيب ' + part.label,
            fetched
          )
        }
      }

      // The download itself is of no further use once it is split up.
      try { raw.delete() } catch { /* best effort */ }
    }

    try { partDir('raw').delete() } catch { /* best effort */ }

    const manifest: Manifest = {
      version: VERSION,
      savedAt: Date.now(),
      bytes: stored,
      juz: Object.fromEntries(
        Object.entries(juz).map(([n, set]) => [n, [...set].sort((a, b) => a - b)])
      ),
    }
    await manifestFile().write(JSON.stringify(manifest))
    forgetManifest()

    report(1, 'تمّ', fetched)
  })()

  return { promise, cancel: () => controller.abort() }
}

// ── reading it back ──────────────────────────────────────────────────────────

/** Writes one surah's worth of a part, and says what it weighed. */
async function writeJson(dir: Directory, surahId: number, value: unknown): Promise<number> {
  const file = new File(dir, `${surahId}.json`)
  await file.write(JSON.stringify(value))
  return file.size
}

async function readJson<T>(file: File): Promise<T | null> {
  try {
    if (!file.exists) return null
    return JSON.parse(await file.text()) as T
  } catch {
    return null
  }
}

/** A surah's text, exactly as the API would have given it. Null if not here. */
export async function readOfflineSurah(surahId: number): Promise<QuranSurah | null> {
  if (!isOfflineReady()) return null
  return readJson<QuranSurah>(surahFile('text', surahId))
}

interface StoredTajweed { n: number; g: number; t: string }

/** A surah's tajweed markup keyed by verse number within the surah. */
export async function readOfflineTajweed(
  surahId: number
): Promise<Record<number, string> | null> {
  if (!isOfflineReady()) return null
  const rows = await readJson<StoredTajweed[]>(surahFile('tajweed', surahId))
  if (!rows) return null
  const out: Record<number, string> = {}
  for (const row of rows) out[row.n] = row.t
  return out
}

/** The tafsir of one verse. */
export async function readOfflineTafsir(
  surahId: number,
  ayahNum: number
): Promise<string | null> {
  if (!isOfflineReady()) return null
  const byAyah = await readJson<Record<number, string>>(surahFile('tafsir', surahId))
  return byAyah?.[ayahNum] ?? null
}

/**
 * A whole juz, rebuilt from the surahs it runs across.
 *
 * The manifest says which those are, so this opens two or three files rather
 * than searching all hundred and fourteen for the ones that match.
 */
export async function readOfflineJuz(juzNum: number): Promise<QuranJuzAyah[] | null> {
  const manifest = readManifest()
  const ids = manifest?.juz[juzNum]
  if (!ids?.length) return null

  const out: QuranJuzAyah[] = []
  for (const id of ids) {
    const surah = await readJson<QuranSurah>(surahFile('text', id))
    if (!surah) return null
    const name = surah.name.replace(/^سُورَةُ\s*/u, '').trim()
    for (const ayah of surah.ayahs) {
      if (ayah.juz !== juzNum) continue
      out.push({
        ...ayah,
        text: ayah.text.replace(/^﻿/u, ''),
        surahNumber: surah.number,
        surahName: name,
      })
    }
  }
  // The API returns a juz in order; rebuilding it surah by surah already is.
  return out.sort((a, b) => a.number - b.number)
}

/** The same juz in tajweed markup, keyed by global ayah number. */
export async function readOfflineJuzTajweed(
  juzNum: number
): Promise<Record<number, string> | null> {
  const manifest = readManifest()
  const ids = manifest?.juz[juzNum]
  if (!ids?.length) return null

  // Which verses belong to the juz is in the text copy, not the tajweed one,
  // so the two are read side by side.
  const out: Record<number, string> = {}
  for (const id of ids) {
    const surah = await readJson<QuranSurah>(surahFile('text', id))
    const rows = await readJson<StoredTajweed[]>(surahFile('tajweed', id))
    if (!surah || !rows) return null

    const inJuz = new Set(
      surah.ayahs.filter((a) => a.juz === juzNum).map((a) => a.numberInSurah)
    )
    for (const row of rows) {
      if (inJuz.has(row.n)) out[row.g] = row.t
    }
  }
  return out
}
