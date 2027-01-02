import { Directory, File, Paths } from 'expo-file-system'
import * as Font from 'expo-font'
import { allowDownload, downloadAllowed } from '@/downloadConsent'
import { MADANI_PAGES, madaniFontBytes } from '@/madani'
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
const BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v1/ttf/'
const FOLDER = 'madani-fonts'
const PAGES_KEY = 'madani-pages'

/** All the pages' fonts together. */
export const MADANI_BYTES = 90_000_000

export const madaniFamily = (page: number) => `MadaniP${page}`
const remote = (page: number) => `${BASE}p${page}.ttf`

/** The reader said no to downloading pages as they are opened. */
export class NotAllowed extends Error {}

function folder(): Directory {
  const dir = new Directory(Paths.document, FOLDER)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

const whole = (file: File, page: number) => file.exists && file.size === madaniFontBytes(page)

/** Fetches one page's font to `file`, or throws and leaves nothing behind. */
async function fetchPage(file: File, page: number, signal?: AbortSignal): Promise<void> {
  try {
    await File.downloadFileAsync(remote(page), file, { idempotent: true, signal })
    if (!whole(file, page)) throw new Error('ملف الصفحة ناقص')
  } catch (err) {
    try { if (file.exists) file.delete() } catch { /* best effort */ }
    throw err
  }
}

const loading = new Map<number, Promise<void>>()

/**
 * Makes a page ready to draw. `ask`: put the question again to a reader who
 * said no before, because they pressed the button themselves.
 */
export function loadMadaniPage(page: number, ask = false): Promise<void> {
  if (Font.isLoaded(madaniFamily(page))) return Promise.resolve()
  const busy = loading.get(page)
  if (busy) return busy
  const job = (async () => {
    let uri = remote(page)
    if (canStoreFiles()) {
      const file = new File(folder(), `p${page}.ttf`)
      if (!whole(file, page)) {
        const ok = await allowDownload(PAGES_KEY, {
          what: 'صفحات مصحف المدينة اللي تفتحها',
          note: 'كل صفحة حوالي ١٥٠ كيلو، بتنزل مرة واحدة وتتحفظ على الموبايل.',
        }, ask)
        if (!ok) throw new NotAllowed()
        await fetchPage(file, page)
      }
      uri = file.uri
    }
    await Font.loadAsync({ [madaniFamily(page)]: { uri } })
  })().finally(() => { loading.delete(page) })
  loading.set(page, job)
  return job
}

export const madaniReady = (page: number) => Font.isLoaded(madaniFamily(page))

/** Gets the next pages ready ahead of the reader. Never asks, never complains. */
export async function warmMadaniPage(page: number): Promise<void> {
  if (page < 1 || page > MADANI_PAGES || madaniReady(page)) return
  try {
    if (canStoreFiles() && !whole(new File(folder(), `p${page}.ttf`), page) && !(await downloadAllowed(PAGES_KEY))) return
    await loadMadaniPage(page)
  } catch { /* it is tried again when it is opened */ }
}

/** Which pages are on the phone whole. */
function savedPages(): Set<number> {
  const out = new Set<number>()
  if (!canStoreFiles()) return out
  try {
    const dir = new Directory(Paths.document, FOLDER)
    if (!dir.exists) return out
    for (const e of dir.list()) {
      const m = e instanceof File ? /^p(\d+)\.ttf$/.exec(e.name) : null
      if (m && whole(e as File, Number(m[1]))) out.add(Number(m[1]))
    }
  } catch { /* an unreadable folder just means nothing is saved */ }
  return out
}

export const countMadaniSaved = () => savedPages().size

const PARALLEL = 6

/** Fetches every page not here yet. Stopped and started again, it carries on. */
export async function downloadMadani(
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<{ failed: number }> {
  const dir = folder()
  const have = savedPages()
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
        await fetchPage(new File(dir, `p${page}.ttf`), page, signal)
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

export function deleteMadani(): void {
  if (!canStoreFiles()) return
  try {
    const dir = new Directory(Paths.document, FOLDER)
    if (dir.exists) dir.delete()
  } catch { /* already gone */ }
}
