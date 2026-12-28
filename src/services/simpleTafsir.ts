// ─────────────────────────────────────────────────────────────────────────────
// The simple tafsir — for a reader who wants to understand an ayah before
// memorizing it, not to study it.
//
// Three published works, each answering one plain question:
//   • What does it mean?        Al-Mukhtasar fi Tafsir al-Quran (Tafsir Center)
//   • What do the words mean?   Al-Muyassar fi Gharib al-Quran
//   • Why this word, not that?  The remarks on word choice in Tafsir as-Sa'di
//                               ("لم يقل… لأن…", "ختمها بهذين الاسمين…")
//
// Each surah is fetched once, as one file per work, and kept on the device —
// so a surah opened once stays explained with no connection, and the whole
// set can be downloaded ahead of time.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { allowDownload } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'

const CDN = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir'
const RAW = 'https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir'
const FOLDER = 'simple-tafsir'

export type SimpleWork = 'meaning' | 'words' | 'saadi'

export const SIMPLE_WORKS: Record<SimpleWork, { slug: string; credit: string }> = {
  meaning: { slug: 'ar-tafsir-al-mukhtasar', credit: 'المختصر في التفسير' },
  words: { slug: 'al-muyassar-fi-al-gharib', credit: 'الميسّر في غريب القرآن' },
  saadi: { slug: 'ar-tafseer-al-saddi', credit: 'تفسير السعدي' },
}

const WORKS = Object.keys(SIMPLE_WORKS) as SimpleWork[]

type ByAyah = Record<number, string>

// ── storage ─────────────────────────────────────────────────────────────────

const memory = new Map<string, ByAyah>()

function surahFile(work: SimpleWork, surahId: number): File | null {
  if (!canStoreFiles()) return null
  try {
    const dir = new Directory(Paths.document, FOLDER, work)
    if (!dir.exists) dir.create({ intermediates: true })
    return new File(dir, `${surahId}.json`)
  } catch {
    return null
  }
}

async function readStored(work: SimpleWork, surahId: number): Promise<ByAyah | null> {
  const file = surahFile(work, surahId)
  try {
    if (file?.exists) return JSON.parse(await file.text()) as ByAyah
  } catch { /* re-fetch */ }
  return null
}

async function fetchSurah(work: SimpleWork, surahId: number, signal?: AbortSignal): Promise<ByAyah> {
  const remote = `${SIMPLE_WORKS[work].slug}/${surahId}.json`
  // jsDelivr is fast but refuses files it has not cached yet — the repository
  // is over its 50 MB package limit — so GitHub's raw host stands behind it.
  let res = await fetch(`${CDN}/${remote}`, { signal }).catch(() => null)
  if (!res?.ok) res = await fetch(`${RAW}/${remote}`, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const rows = (await res.json()) as { ayah: number; text: string }[]
  const out: ByAyah = {}
  for (const r of rows) if (r?.ayah && r.text?.trim()) out[r.ayah] = r.text.trim()
  const file = surahFile(work, surahId)
  if (file) {
    try { await file.write(JSON.stringify(out)) } catch { /* memory only */ }
  }
  return out
}

/** The reader's word, given once, that a surah's tafsir may come down as it is opened. */
const mayFetch = (again: boolean) => canStoreFiles()
  ? allowDownload('simple-tafsir', {
      what: 'التفسير المبسّط لكل سورة تفتح تفسيرها',
      note: 'ملفات نصوص صغيرة، كل سورة بتنزل مرة واحدة.',
    }, again)
  : Promise.resolve(true)

/**
 * One work's text for a whole surah: memory, then disk, then the network,
 * once the reader has agreed to that. `again` asks even after a no.
 */
export async function getSimpleSurah(work: SimpleWork, surahId: number, again = false): Promise<ByAyah> {
  const key = `${work}/${surahId}`
  const hit = memory.get(key)
  if (hit) return hit
  let data = await readStored(work, surahId)
  if (!data) {
    if (!(await mayFetch(again))) throw new Error('download declined')
    data = await fetchSurah(work, surahId)
  }
  memory.set(key, data)
  return data
}

// ── reading it ──────────────────────────────────────────────────────────────

/** Sa'di quotes the ayah in {…}; set it the way the mushaf does, ﴿…﴾. */
function tidy(text: string): string {
  return text
    // The source escapes its own quotation marks: «من» reads better than \" من \".
    .replace(/\\?"\s*([^"\\]{1,40}?)\s*\\?"/g, '«$1»')
    .replace(/\\"/g, '"')
    .replace(/\{\s*/g, '﴿').replace(/\s*\}/g, '﴾')
    .replace(/\s+,/g, '،').replace(/,/g, '،')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

/**
 * The sentences where Sa'di stops to say why the Quran chose this word or
 * this form — "لم يقل…", "وأتى بـ«على»…", "ختمها بهذين الاسمين…".
 */
const WHY_MARKERS = new RegExp([
  'لم يقل', 'ولم يقل', 'دون أن يقول', 'ولم يذكر',
  'ختمها', 'ختم الآية', 'ختم هذه', 'وختم',
  'وأتى ب', 'أتى ب', 'وجاء ب', 'وعبّر', 'عبّر ب', 'عبر ب', 'بصيغة',
  'وحذف', 'وأفرد', 'وقدّم', 'وقدم ', 'وأخّر',
  'وفي قوله', 'إشارة إلى', 'للدلالة على', 'الدالة على',
  'الاسمين', 'الاسم الكريم', 'المناسب',
].join('|'))

const MAX_REMARK = 380

export function whyRemarks(saadi: string): string[] {
  const sentences = saadi.split(/(?<=[.!؟])\s+|\n+/).map((x) => x.trim()).filter(Boolean)
  const out: string[] = []
  for (const sentence of sentences) {
    if (!WHY_MARKERS.test(sentence)) continue
    const t = tidy(sentence)
    out.push(t.length > MAX_REMARK ? t.slice(0, MAX_REMARK).replace(/\s+\S*$/, '') + '…' : t)
    if (out.length >= 4) break
  }
  return out
}

/** The words section comes as "﴿word﴾: meaning" paragraphs. */
function wordLines(text: string): string[] {
  return text.split(/\n+/).map((x) => x.trim()).filter(Boolean)
}

export interface SimpleExplanation {
  /** The ayah in plain words. */
  meaning: string
  /** "﴿word﴾: meaning", one per line. */
  words: string[]
  /** Why this word or form was chosen, where Sa'di remarks on it. */
  why: string[]
  /** Sa'di in full, for whoever wants more. */
  saadi: string
}

/**
 * Everything the simple tafsir has to say about one ayah.
 *
 * Each work is asked separately, so one that cannot be reached leaves its
 * section empty instead of taking the others down with it. Throws only when
 * none of them could be had.
 */
export async function getSimpleExplanation(surahId: number, ayahNum: number, again = false): Promise<SimpleExplanation> {
  const [meaning, words, saadi] = await Promise.allSettled(
    WORKS.map((w) => getSimpleSurah(w, surahId, again).then((m) => m[ayahNum] ?? ''))
  )
  if ([meaning, words, saadi].every((r) => r.status === 'rejected')) {
    throw new Error('simple tafsir unavailable')
  }
  const val = (r: PromiseSettledResult<string>) => (r.status === 'fulfilled' ? r.value : '')
  const saadiText = val(saadi)
  return {
    meaning: tidy(val(meaning)),
    words: wordLines(val(words)),
    why: whyRemarks(saadiText),
    saadi: tidy(saadiText),
  }
}

// ── the whole of it, ahead of time ──────────────────────────────────────────

/** Whether every surah of every work is on the device. */
export function isSimpleTafsirDownloaded(): boolean {
  if (!canStoreFiles()) return false
  try {
    for (const w of WORKS) {
      const dir = new Directory(Paths.document, FOLDER, w)
      if (!dir.exists) return false
      for (let id = 1; id <= 114; id++) if (!new File(dir, `${id}.json`).exists) return false
    }
    return true
  } catch {
    return false
  }
}

/**
 * Downloads whatever is not already here — 342 small files, a few at a time.
 * `onProgress` gets a fraction from 0 to 1.
 */
export function downloadSimpleTafsir(onProgress: (fraction: number) => void): {
  promise: Promise<void>
  cancel: () => void
} {
  const controller = new AbortController()
  const jobs: [SimpleWork, number][] = []
  for (const w of WORKS) for (let id = 1; id <= 114; id++) jobs.push([w, id])

  const promise = (async () => {
    let done = 0
    let next = 0
    const worker = async () => {
      while (next < jobs.length) {
        if (controller.signal.aborted) throw new Error('cancelled')
        const [w, id] = jobs[next++]
        const file = surahFile(w, id)
        if (!file?.exists) await fetchSurah(w, id, controller.signal)
        done++
        onProgress(done / jobs.length)
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
  })()

  return { promise, cancel: () => controller.abort() }
}

/** What the downloaded files weigh, for the size shown in settings. */
export function simpleTafsirBytes(): number {
  if (!canStoreFiles()) return 0
  let total = 0
  try {
    for (const w of WORKS) {
      const dir = new Directory(Paths.document, FOLDER, w)
      if (!dir.exists) continue
      for (let id = 1; id <= 114; id++) {
        const f = new File(dir, `${id}.json`)
        if (f.exists) total += f.size ?? 0
      }
    }
  } catch { /* best effort */ }
  return total
}

/** Roughly what the whole simple tafsir weighs, before it is fetched. */
export const SIMPLE_APPROX_BYTES = 15 * 1024 * 1024

export function removeSimpleTafsir(): void {
  memory.clear()
  try {
    const dir = new Directory(Paths.document, FOLDER)
    if (dir.exists) dir.delete()
  } catch { /* best effort */ }
}
