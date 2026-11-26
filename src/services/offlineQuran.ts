// ─────────────────────────────────────────────────────────────────────────────
// The whole Quran on the device — the text and the tafsir.
//
// The reader already keeps whatever has been read before, in AsyncStorage,
// one entry per request. That is enough to reopen a surah on the train and no
// more: it only ever holds what has already been opened once with a
// connection. This puts the entire book down in one go, ahead of time.
//
// It arrives as three requests, not six thousand. alquran.cloud will serve a
// whole edition at `/quran/{edition}`, so the text and the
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

export type PartKey = 'text' | 'tafsir'

export interface Part {
  key: PartKey
  edition: string
  label: string
  /** Roughly what it weighs, for showing a size before anything is fetched. */
  approxBytes: number
}

export const PARTS: Part[] = [
  { key: 'text', edition: 'quran-uthmani', label: 'نص المصحف', approxBytes: 2_109_200 },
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
  searchIndex = null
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


// ── searching it ─────────────────────────────────────────────────────────────

/**
 * Folds Arabic down to its bare letters, so a word typed plainly on a phone
 * keyboard finds the same word in the Uthmani script.
 *
 * Two readings of the dagger alif are kept, because the script uses it both
 * where plain spelling drops the alif (ٱلرَّحْمَٰن → الرحمن) and where plain
 * spelling writes one (ٱلصَّلَوٰة → الصلاة).
 */
export function foldArabic(text: string, daggerAsAlif: boolean): string {
  let t = text
    .replace(/[\u0671\u0672\u0673\u0622\u0623\u0625]/g, 'ا') // ٱ أ إ آ → ا
    .replace(/\u0640/g, '') // tatweel
  t = daggerAsAlif
    ? t.replace(/\u0670/g, 'ا')
    : t.replace(/[وى]\u0670/g, 'ا').replace(/\u0670/g, '')
  return t
    .replace(/[\u064B-\u065F\u06D6-\u06ED\u08D3-\u08FF]/g, '') // marks, small letters
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/\s+/g, ' ')
    .trim()
}

interface SearchRow {
  number: number
  numberInSurah: number
  juz: number
  page: number
  text: string
  surah: number
  name: string
  plain: string
  alif: string
}

/** The whole book folded once and kept, so every later search is instant. */
let searchIndex: Promise<SearchRow[] | null> | null = null

function buildSearchIndex(): Promise<SearchRow[] | null> {
  if (searchIndex) return searchIndex
  searchIndex = (async () => {
    const rows: SearchRow[] = []
    for (let id = 1; id <= 114; id++) {
      const surah = await readJson<QuranSurah>(surahFile('text', id))
      if (!surah) return null
      for (const a of surah.ayahs) {
        rows.push({
          number: a.number,
          numberInSurah: a.numberInSurah,
          juz: a.juz,
          page: a.page,
          text: a.text,
          surah: id,
          name: surah.name,
          plain: foldArabic(a.text, false),
          alif: foldArabic(a.text, true),
        })
      }
    }
    return rows
  })().catch(() => null)
  // A failed build is not kept, so the next search tries again.
  searchIndex.then((r) => { if (!r) searchIndex = null })
  return searchIndex
}

/**
 * Searches the downloaded text with no connection. Null when the Quran is
 * not on the device, so the caller can go to the network instead.
 */
export async function searchOfflineQuran(query: string, surahId?: number): Promise<{
  count: number
  matches: {
    number: number; text: string; numberInSurah: number; juz: number; page: number
    surah: { number: number; name: string; englishName: string }
  }[]
} | null> {
  if (!isOfflineReady()) return null
  const rows = await buildSearchIndex()
  if (!rows) return null
  const a = foldArabic(query, false)
  const b = foldArabic(query, true)
  if (!a) return { count: 0, matches: [] }
  const matches = rows
    .filter((r) => (!surahId || r.surah === surahId)
      && (r.plain.includes(a) || r.alif.includes(a) || r.plain.includes(b) || r.alif.includes(b)))
    .map((r) => ({
      number: r.number,
      text: r.text,
      numberInSurah: r.numberInSurah,
      juz: r.juz,
      page: r.page,
      surah: { number: r.surah, name: r.name, englishName: '' },
    }))
  return { count: matches.length, matches }
}
