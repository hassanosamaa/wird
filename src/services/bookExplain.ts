// ─────────────────────────────────────────────────────────────────────────────
// «اشرحلي» for the books, the hadith and the Names.
//
// A plain Egyptian-Arabic explanation of each passage, written ahead of time
// with AI assistance from the passage itself and shipped inside the app — no
// connection needed. One asset per book, opened only when that book is read.
//
// Keys:
//   books, Riyad : "{chapterId}:{entryIndex}:{passageIndex}" — passages as
//                  cut by splitPassages, the same cut the screens show
//   Nawawi       : "{hadith index}"
//   Names        : "{name id}"
// ─────────────────────────────────────────────────────────────────────────────

import { EXPLAIN_FILES } from '@/data/explainFiles'
import { readTextAsset } from '@/services/easyTafsir'

const memory = new Map<string, Record<string, string>>()

/** Whether this book has explanations shipped with the app. */
export function hasBookExplain(book: string): boolean {
  return EXPLAIN_FILES[book] != null
}

async function loadBook(book: string): Promise<Record<string, string> | null> {
  const hit = memory.get(book)
  if (hit) return hit
  const mod = EXPLAIN_FILES[book]
  if (mod == null) return null
  const data = JSON.parse(await readTextAsset(mod)) as Record<string, string>
  memory.set(book, data)
  return data
}

/** The explanation of one passage, or null. */
export async function getPassageExplanation(book: string, key: string): Promise<string | null> {
  return (await loadBook(book))?.[key] ?? null
}

/** The key of a passage in a book chapter, matching what the screens cut. */
export function passageKey(chapterId: number, entry: number, passage: number): string {
  return `${chapterId}:${entry}:${passage}`
}
