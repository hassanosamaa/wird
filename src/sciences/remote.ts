// ─────────────────────────────────────────────────────────────────────────────
// The paid chapters of a «علوم شرعية» book.
//
// The app carries each book's first chapter whole and the rest as titles
// (scripts/build-science-books.mjs). The rest sits on R2 at
// sciences/<id>/v<N>/chapters.json; once the book is bought it is downloaded
// one time and kept in the document directory, and read from there without a
// connection ever after.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import type { PaidPart } from './types'

const R2 = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/sciences/'

export const paidUrl = (book: string, version: number) => `${R2}${book}/v${version}/chapters.json`

function fileOf(book: string, version: number): File {
  const d = new Directory(Paths.document, 'sciences')
  if (!d.exists) d.create({ intermediates: true })
  return new File(d, `${book}-v${version}.json`)
}

/** The paid chapters already on the phone, or null. */
export function readPaid(book: string, version: number): PaidPart | null {
  if (!canStoreFiles()) return null
  try {
    const f = fileOf(book, version)
    if (!f.exists) return null
    const part = JSON.parse(f.textSync()) as PaidPart
    return Array.isArray(part.chapters) ? part : null
  } catch {
    return null
  }
}

/** Fetches the paid chapters and keeps them. Throws a message worth showing. */
export async function downloadPaid(book: string, version: number): Promise<void> {
  if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
  let text: string
  try {
    const res = await fetch(paidUrl(book, version), { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    text = await res.text()
  } catch {
    throw new Error('مفيش اتصال بالنت، أو الملف مش متاح دلوقتي. جرّب تاني.')
  }
  let part: PaidPart
  try {
    part = JSON.parse(text) as PaidPart
    if (!Array.isArray(part.chapters) || part.chapters.length === 0) throw new Error()
  } catch {
    throw new Error('الملف اللي اتحمّل مش سليم. جرّب تاني.')
  }
  const f = fileOf(book, version)
  if (f.exists) f.delete()
  f.create()
  f.write(text)
}
