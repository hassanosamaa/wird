import { Directory, File, Paths } from 'expo-file-system'
import AYAH_COUNTS from '@/data/ayahCounts.json'
import { canStoreFiles } from '@/services/storage'

/**
 * The mushaf's own voices: one file per ayah, from everyayah.com.
 *
 * Each reciter is kept in a folder of its own, apart from the recitations in
 * the downloads tab, because it is part of the mushaf rather than something
 * to manage there. Several can be on the device at once; the reader picks
 * which one the mushaf recites in.
 */
export type VoiceId = 'husary' | 'minshawi' | 'banna' | 'abdulbasit' | 'alafasy'

export interface Voice {
  id: VoiceId
  /** The full name, for headings. */
  name: string
  /** What a chip has room for. */
  short: string
  base: string
  folder: string
  /** The whole mushaf, roughly, in megabytes. */
  approxMB: number
}

// Sizes scaled from one ayah (2:255) against Al-Husary's known ~750 MB.
export const VOICES: Voice[] = [
  { id: 'husary', name: 'محمود خليل الحصري', short: 'الحصري', base: 'https://everyayah.com/data/Husary_64kbps/', folder: 'ayah-audio-husary', approxMB: 750 },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', short: 'المنشاوي', base: 'https://everyayah.com/data/Minshawy_Murattal_128kbps/', folder: 'ayah-audio-minshawi', approxMB: 1700 },
  { id: 'banna', name: 'محمود علي البنا', short: 'البنا', base: 'https://everyayah.com/data/Mahmoud_Ali_Al_Banna_32kbps/', folder: 'ayah-audio-banna', approxMB: 350 },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد', short: 'عبد الباسط', base: 'https://everyayah.com/data/Abdul_Basit_Murattal_64kbps/', folder: 'ayah-audio-abdulbasit', approxMB: 675 },
  { id: 'alafasy', name: 'مشاري راشد العفاسي', short: 'مشاري', base: 'https://everyayah.com/data/Alafasy_64kbps/', folder: 'ayah-audio-alafasy', approxMB: 640 },
]

export const DEFAULT_VOICE: VoiceId = 'husary'

export function voiceOf(id: VoiceId | string | undefined): Voice {
  return VOICES.find((v) => v.id === id) ?? VOICES[0]
}

const COUNTS = AYAH_COUNTS as number[]
export const TOTAL_AYAHS = COUNTS.reduce((n, c) => n + c, 0)

/** How many ayahs a surah has (1-based surah number). */
export function ayahsIn(surah: number): number {
  return COUNTS[surah - 1] ?? 0
}
const pad = (n: number) => String(n).padStart(3, '0')

function folder(voice: VoiceId): Directory {
  const dir = new Directory(Paths.document, voiceOf(voice).folder)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

function fileFor(voice: VoiceId, surah: number, ayah: number): File {
  return new File(folder(voice), `${pad(surah)}${pad(ayah)}.mp3`)
}

export function remoteUrl(voice: VoiceId, surah: number, ayah: number): string {
  return `${voiceOf(voice).base}${pad(surah)}${pad(ayah)}.mp3`
}

/** A few hundred bytes is an error page, not a verse. */
function saved(file: File): boolean {
  return file.exists && file.size > 1024
}

/**
 * Where to play an ayah from: the saved file, fetching that one file first
 * when it is not on the device yet — so every ayah heard once stays.
 */
export async function ensureAyah(voice: VoiceId, surah: number, ayah: number): Promise<string> {
  if (!canStoreFiles()) return remoteUrl(voice, surah, ayah)
  const target = fileFor(voice, surah, ayah)
  if (saved(target)) return target.uri
  const got = await File.downloadFileAsync(remoteUrl(voice, surah, ayah), target, { idempotent: true })
  if (!saved(got)) {
    try { got.delete() } catch { /* best effort */ }
    throw new Error('تعذّر تحميل الآية')
  }
  return got.uri
}

/** How many ayahs are already on the device. */
export function countSaved(voice: VoiceId): number {
  if (!canStoreFiles()) return 0
  try {
    return folder(voice).list().filter((e) => e instanceof File && e.size > 1024).length
  } catch {
    return 0
  }
}

/** Every (surah, ayah) in the mushaf, in order. */
function allAyahs(): [number, number][] {
  const out: [number, number][] = []
  COUNTS.forEach((n, i) => { for (let a = 1; a <= n; a++) out.push([i + 1, a]) })
  return out
}

/**
 * Fetches every ayah not yet saved, a few at a time. Stopping and starting
 * again picks up where it left off, since saved files are skipped.
 */
export async function downloadAll(
  voice: VoiceId,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<{ failed: number }> {
  const queue = allAyahs()
  let done = 0
  let failed = 0
  const missing: [number, number][] = []
  for (const [s, a] of queue) {
    if (saved(fileFor(voice, s, a))) done++
    else missing.push([s, a])
  }
  onProgress(done, TOTAL_AYAHS)

  let next = 0
  const worker = async () => {
    while (!signal.aborted && next < missing.length) {
      const [s, a] = missing[next++]
      try {
        const target = fileFor(voice, s, a)
        const got = await File.downloadFileAsync(remoteUrl(voice, s, a), target, { idempotent: true, signal })
        if (saved(got)) done++
        else { failed++; try { got.delete() } catch { /* best effort */ } }
      } catch {
        if (signal.aborted) return
        failed++
      }
      onProgress(done, TOTAL_AYAHS)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  return { failed }
}

/** Removes every saved ayah of one reciter. */
export function deleteAll(voice: VoiceId): void {
  if (!canStoreFiles()) return
  try {
    const dir = new Directory(Paths.document, voiceOf(voice).folder)
    if (dir.exists) dir.delete()
  } catch {
    // Already gone.
  }
}
