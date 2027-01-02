import { Directory, File, Paths } from 'expo-file-system'
import * as Font from 'expo-font'
import { allowDownload, downloadAllowed } from '@/downloadConsent'
import { MADANI_PAGES, madaniFontBytes, type MadaniPrint } from '@/madani'
import { canStoreFiles } from '@/services/storage'

/**
 * The Madani mushaf's letters: one font a page, as the King Fahd Complex made
 * them, kept on the phone once fetched.
 *
 * A page is only ever drawn in its own font, whole. In another font its text
 * is unrelated letters, and in a half-downloaded one words could go missing —
 * so a file of any other size than the one the pages were checked against is
 * thrown away rather than used.
 */
const BASE = 'https://verses.quran.foundation/fonts/quran/hafs/'

/** Each print's letters: where they come from, where they are kept, all of them together in bytes. */
const PRINTS: Record<MadaniPrint, {
  url: string; folder: string; family: string; consent: string; what: string; each: string; bytes: number
}> = {
  plain: {
    url: 'v1/ttf/', folder: 'madani-fonts', family: 'MadaniP', consent: 'madani-pages',
    what: 'صفحات مصحف المدينة اللي تفتحها', each: '١٥٠ كيلو', bytes: 90_000_000,
  },
  tajweed: {
    url: 'v4/colrv1/ttf/', folder: 'madani-tajweed-fonts', family: 'MadaniT', consent: 'madani-tajweed-pages',
    what: 'صفحات مصحف المدينة الملوّنة اللي تفتحها', each: '٢٧٠ كيلو', bytes: 167_000_000,
  },
}

export const madaniBytes = (print: MadaniPrint) => PRINTS[print].bytes
export const madaniFamily = (page: number, print: MadaniPrint) => `${PRINTS[print].family}${page}`
const remote = (page: number, print: MadaniPrint) => `${BASE}${PRINTS[print].url}p${page}.ttf`

/** The reader said no to downloading pages as they are opened. */
export class NotAllowed extends Error {}

function folder(print: MadaniPrint): Directory {
  const dir = new Directory(Paths.document, PRINTS[print].folder)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

const whole = (file: File, page: number, print: MadaniPrint) =>
  file.exists && file.size === madaniFontBytes(page, print)

/** Fetches one page's font to `file`, or throws and leaves nothing behind. */
async function fetchPage(file: File, page: number, print: MadaniPrint, signal?: AbortSignal): Promise<void> {
  try {
    await File.downloadFileAsync(remote(page, print), file, { idempotent: true, signal })
    if (!whole(file, page, print)) throw new Error('ملف الصفحة ناقص')
  } catch (err) {
    try { if (file.exists) file.delete() } catch { /* best effort */ }
    throw err
  }
}

const loading = new Map<string, Promise<void>>()

/**
 * Makes a page ready to draw. `ask`: put the question again to a reader who
 * said no before, because they pressed the button themselves.
 */
export function loadMadaniPage(page: number, print: MadaniPrint, ask = false): Promise<void> {
  const family = madaniFamily(page, print)
  if (Font.isLoaded(family)) return Promise.resolve()
  const busy = loading.get(family)
  if (busy) return busy
  const job = (async () => {
    let uri = remote(page, print)
    if (canStoreFiles()) {
      const file = new File(folder(print), `p${page}.ttf`)
      if (!whole(file, page, print)) {
        const ok = await allowDownload(PRINTS[print].consent, {
          what: PRINTS[print].what,
          note: `كل صفحة حوالي ${PRINTS[print].each}، بتنزل مرة واحدة وتتحفظ على الموبايل.`,
        }, ask)
        if (!ok) throw new NotAllowed()
        await fetchPage(file, page, print)
      }
      uri = file.uri
    }
    await Font.loadAsync({ [family]: { uri } })
  })().finally(() => { loading.delete(family) })
  loading.set(family, job)
  return job
}

export const madaniReady = (page: number, print: MadaniPrint) => Font.isLoaded(madaniFamily(page, print))

/** Gets the next pages ready ahead of the reader. Never asks, never complains. */
export async function warmMadaniPage(page: number, print: MadaniPrint): Promise<void> {
  if (page < 1 || page > MADANI_PAGES || madaniReady(page, print)) return
  try {
    if (canStoreFiles() && !whole(new File(folder(print), `p${page}.ttf`), page, print)
      && !(await downloadAllowed(PRINTS[print].consent))) return
    await loadMadaniPage(page, print)
  } catch { /* it is tried again when it is opened */ }
}

/** Which pages are on the phone whole. */
function savedPages(print: MadaniPrint): Set<number> {
  const out = new Set<number>()
  if (!canStoreFiles()) return out
  try {
    const dir = new Directory(Paths.document, PRINTS[print].folder)
    if (!dir.exists) return out
    for (const e of dir.list()) {
      const m = e instanceof File ? /^p(\d+)\.ttf$/.exec(e.name) : null
      if (m && whole(e as File, Number(m[1]), print)) out.add(Number(m[1]))
    }
  } catch { /* an unreadable folder just means nothing is saved */ }
  return out
}

export const countMadaniSaved = (print: MadaniPrint) => savedPages(print).size

const PARALLEL = 6

/** Fetches every page not here yet. Stopped and started again, it carries on. */
export async function downloadMadani(
  print: MadaniPrint,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<{ failed: number }> {
  const dir = folder(print)
  const have = savedPages(print)
  const missing: number[] = []
  for (let p = 1; p <= MADANI_PAGES; p++) if (!have.has(p)) missing.push(p)
  let done = have.size
  let failed = 0
  let next = 0
  onProgress(done)
  const worker = async () => {
    while (!signal.aborted && next < missing.length) {
      const page = missing[next++]
      try {
        await fetchPage(new File(dir, `p${page}.ttf`), page, print, signal)
        done++
      } catch {
        if (signal.aborted) return
        failed++
      }
      onProgress(done)
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return { failed }
}

export function deleteMadani(print: MadaniPrint): void {
  if (!canStoreFiles()) return
  try {
    const dir = new Directory(Paths.document, PRINTS[print].folder)
    if (dir.exists) dir.delete()
  } catch { /* already gone */ }
}
