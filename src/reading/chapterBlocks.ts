import { useMemo } from 'react'
import { bookById, explainKeyOf, type BookChapter } from '@/tazkiyahBooks'
import { hasBookExplain } from '@/services/bookExplain'
import { splitPassages } from '@/services/explainSection'
import { useExplains } from '@/hooks/useExplains'
import { textBlocks, type TextBlock } from '@/reading/pages'

/**
 * A text and its plain explanation, ready for BookReader: each passage's
 * pages, then «ببساطة». Null while the explanations are being read.
 */
export function useExplainedBlocks(bookId: string | null, title: string, parts: { key: string; text: string }[]): TextBlock[] | null {
  const explains = useExplains(bookId, parts.map((p) => p.key))
  return useMemo(
    () =>
      explains &&
      parts.flatMap(({ key, text }, i) => [
        ...textBlocks(text, i === 0 ? { title } : {}),
        ...(explains[key] ? textBlocks(explains[key], { label: 'ببساطة' }) : []),
      ]),
    [explains, title, parts],
  )
}

const NO_PARTS: { key: string; text: string }[] = []

/** A chapter of one of the books. Where explanations are written it is cut as they were, each after its passage. */
export function useChapterBlocks(bookId: string | null, chapter: BookChapter | undefined): TextBlock[] | null {
  const written = !!bookId && !!bookById(bookId) && hasBookExplain(bookId)
  const parts = useMemo(
    () =>
      chapter
        ? chapter.entries.flatMap((entry, i) =>
            (written ? splitPassages(entry) : [entry]).map((text, j) => ({ key: explainKeyOf(chapter, i, j), text })))
        : NO_PARTS,
    [chapter, written],
  )
  return useExplainedBlocks(written ? bookId : null, chapter?.titleAr ?? '', parts)
}
