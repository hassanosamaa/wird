import { useEffect, useState } from 'react'
import { getPassageExplanation } from '@/services/bookExplain'

/**
 * The plain explanations of a chapter's passages, by key: null while they are
 * read from the app's own files, and empty where the book has none.
 * `keys` is compared by its content.
 */
export function useExplains(book: string | null, keys: string[]): Record<string, string> | null {
  const id = book ? `${book}#${keys.join(',')}` : ''
  const [found, setFound] = useState<{ id: string; texts: Record<string, string> } | null>(null)

  useEffect(() => {
    if (!book) return
    let alive = true
    Promise.all(keys.map((k) => getPassageExplanation(book, k).catch(() => null))).then((texts) => {
      if (!alive) return
      const byKey: Record<string, string> = {}
      texts.forEach((t, i) => { if (t) byKey[keys[i]] = t })
      setFound({ id, texts: byKey })
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!book) return NONE
  return found?.id === id ? found.texts : null
}

const NONE: Record<string, string> = {}
