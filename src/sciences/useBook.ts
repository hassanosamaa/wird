import { useMemo, useState } from 'react'
import { useSciences } from '@/store/sciences'
import { forgetBook, sciBook } from './index'
import { downloadPaid } from './remote'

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

/** A download the reader started: whether it is running, and what went wrong. */
export function useBookDownload(id: string) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const start = async () => {
    if (busy) return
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
