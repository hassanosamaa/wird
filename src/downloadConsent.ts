// ─────────────────────────────────────────────────────────────────────────────
// Nothing is downloaded behind the reader's back.
//
// Every file the app keeps on the phone passes through here first: the reader
// is told what it is, roughly how big, and that it uses their internet, and
// it comes down only on a yes. Three ways to ask:
//   • askDownload    a button was pressed: asked every time.
//   • allowDownload  many small files, fetched as they are needed (an ayah as
//                    it is heard): asked once, and a yes is remembered.
//   • offerDownload  the app wants a file by itself: it waits until nothing
//                    else is on screen, and a no is remembered.
// ─────────────────────────────────────────────────────────────────────────────

import { AppState } from 'react-native'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { alertOpen, showAlert } from '@/components/AppAlert'

export interface DownloadAsk {
  /** What is coming down, as the reader would call it. */
  what: string
  /** Its size in bytes, when known. */
  bytes?: number
  /** Asked for its size when `bytes` is not known. */
  url?: string
  /** Why it is needed, or anything else worth knowing first. */
  note?: string
}

interface Consent {
  allowed: Record<string, true>
  declined: Record<string, true>
}

const useConsent = create<Consent>()(
  persist(
    (): Consent => ({ allowed: {}, declined: {} }),
    { name: 'wird-download-consent', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/** The answers given before, read from the phone. */
async function hydrated(): Promise<void> {
  if (useConsent.persist.hasHydrated()) return
  await new Promise<void>((resolve) => {
    const off = useConsent.persist.onFinishHydration(() => { off(); resolve() })
    setTimeout(resolve, 2000)
  })
}

export const MB = 1024 * 1024

function sizeText(bytes: number): string {
  const n = bytes < MB ? Math.max(1, Math.round(bytes / 1024)) : Math.round(bytes / MB)
  const digits = String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
  return `${digits} ${bytes < MB ? 'كيلو' : 'ميجا'}`
}

/** A file's size from its headers alone; undefined when the server is slow or will not say. */
export async function sizeOf(url: string): Promise<number | undefined> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 1500)
  try {
    const res = await fetch(url, { method: 'HEAD', signal: ctl.signal })
    const n = Number(res.headers.get('content-length'))
    return res.ok && n > 1024 ? n : undefined
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

type Answer = 'yes' | 'no' | 'replaced'

/** Puts the question on screen. `replaced`: another dialog came up over it, unanswered. */
function ask({ what, note }: DownloadAsk, size: number | undefined): Promise<Answer> {
  return new Promise((resolve) => {
    showAlert(
      'تحميل من النت؟',
      [
        `هنحمّل ${what} بالنت بتاعك${size ? `، حوالي ${sizeText(size)}` : ''}، وبعدها يشتغل من غير نت.`,
        note,
      ].filter(Boolean).join('\n\n'),
      [
        { text: 'مش دلوقتي', style: 'cancel', onPress: (replaced) => resolve(replaced ? 'replaced' : 'no') },
        { text: 'حمّل', onPress: () => resolve('yes') },
      ],
    )
  })
}

/** Tells the reader what is about to be downloaded; true only if they agree. */
export async function askDownload(q: DownloadAsk): Promise<boolean> {
  const size = q.bytes ?? (q.url ? await sizeOf(q.url) : undefined)
  return (await ask(q, size)) === 'yes'
}

/** One question at a time for each key, shared by whoever asks. */
const asking = new Map<string, Promise<boolean>>()

function shared(key: string, run: () => Promise<boolean>): Promise<boolean> {
  const busy = asking.get(key)
  if (busy) return busy
  const job = run().finally(() => { asking.delete(key) })
  asking.set(key, job)
  return job
}

/** Said no to since the app was opened. */
const refused = new Set<string>()

export async function downloadAllowed(key: string): Promise<boolean> {
  await hydrated()
  return !!useConsent.getState().allowed[key]
}

const allow = (key: string) =>
  useConsent.setState((s) => ({ allowed: { ...s.allowed, [key]: true } }))

/**
 * Asks once for a whole kind of small files; a yes holds from then on.
 * With `again` false, a no holds until the app is next opened.
 */
export function allowDownload(key: string, q: DownloadAsk, again = true): Promise<boolean> {
  return shared(key, async () => {
    if (await downloadAllowed(key)) return true
    if (!again && refused.has(key)) return false
    const ok = await askDownload({
      ...q,
      note: [q.note, 'هنسألك المرة دي بس.'].filter(Boolean).join(' '),
    })
    if (ok) allow(key)
    else refused.add(key)
    return ok
  })
}

const startedAt = Date.now()
/** Clear of the opening picture. */
const SETTLED_MS = 3500

/** Resolves once the app is in front of the reader with no other dialog up. */
function quietMoment(): Promise<void> {
  return new Promise((resolve) => {
    const look = () => {
      const settled = Date.now() - startedAt > SETTLED_MS
      if (settled && AppState.currentState === 'active' && !alertOpen()) resolve()
      else setTimeout(look, 1000)
    }
    look()
  })
}

/** The offers wait in line, so two never come up at once. */
let line: Promise<unknown> = Promise.resolve()

/**
 * For a download nobody pressed a button for. A no is kept, so the same thing
 * is never offered twice; with `remember`, so is a yes.
 */
export function offerDownload(key: string, q: DownloadAsk, remember = false): Promise<boolean> {
  return shared(key, async () => {
    await hydrated()
    const { allowed, declined } = useConsent.getState()
    if (allowed[key]) return true
    if (declined[key]) return false
    const size = q.bytes ?? (q.url ? await sizeOf(q.url) : undefined)
    const turn = line.then(async () => {
      await quietMoment()
      return ask(q, size)
    })
    line = turn.catch(() => {})
    const answer = await turn
    const ok = answer === 'yes'
    // Covered by another dialog is not a no: it is offered again another time.
    if (answer === 'no') useConsent.setState((s) => ({ declined: { ...s.declined, [key]: true } }))
    else if (ok && remember) allow(key)
    return ok
  })
}
