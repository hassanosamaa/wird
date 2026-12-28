import { useMemo, useRef, useState } from 'react'
import { askDownload } from '@/downloadConsent'
import { useSciences } from '@/store/sciences'
import { forgetBook, sciBook } from './index'
import { downloadPaid, paidUrl } from './remote'

/** The book as this phone has it, read again after the paid chapters arrive. */
export function useSciBook(id: string) {
  const stamp = useSciences((s) => s.downloaded[id])
  return useMemo(() => sciBook(id), [id, stamp])
}

/** Downloads the paid chapters of a bought book and keeps them. */
export async function fetchWholeBook(id: string): Promise<void> {
  const version = sciBook(id)?.paidVersion
  if (!version) return
  await downloadPaid(id, version)
  forgetBook(id)
  useSciences.getState().markDownloaded(id, version)
}

/** The book's download, asked for before it starts: whether it is running, and what went wrong. */
export function useBookDownload(id: string) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const asking = useRef(false)
  const start = async () => {
    if (busy || asking.current) return
    const book = sciBook(id)
    if (!book?.paidVersion) return
    asking.current = true
    const ok = await askDownload({
      what: `باقي كتاب «${book.book.title}»`,
      url: paidUrl(id, book.paidVersion),
    }).finally(() => { asking.current = false })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await fetchWholeBook(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حصلت مشكلة في التحميل. جرّب تاني.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, start }
}
