import { fold } from '@/quranSearch'
import { SUBJECTS, type Subject } from '@/journey/data/ask'

/** Letters joined on before a word, tried off it: «والرزق», «بالصبر», «لوالدي». */
const JOINED = ['وال', 'فال', 'بال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل']

function forms(word: string): string[] {
  return [word, ...JOINED.filter((p) => word.startsWith(p) && word.length - p.length >= 3).map((p) => word.slice(p.length))]
}

/** The subjects a question is about, the closest first; none when its words match nothing. */
export function subjectsFor(question: string): Subject[] {
  const text = fold(question)
  if (!text) return []
  const tokens = text.split(' ').map(forms)
  const score = (s: Subject) => s.words.reduce((n, raw) => {
    const w = fold(raw)
    if (w.includes(' ')) return n + (` ${text} `.includes(` ${w} `) ? 3 : 0)
    // A long word may carry an ending («الصابرين»); a short one must be the word itself.
    return n + (tokens.some((t) => t.some((f) => f === w || (w.length >= 4 && f.startsWith(w)))) ? 1 : 0)
  }, 0)
  return SUBJECTS.map((s) => ({ s, n: score(s) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.s)
}

const DANGER = ['انتحر', 'انتحار', 'انهي حياتي', 'اموت نفسي', 'اقتل نفسي', 'اذي نفسي', 'مش عايز اعيش', 'مش عايزه اعيش'].map(fold)

/** Whether the words speak of the writer harming themselves: answered with people first, not a page. */
export const inDanger = (question: string) => {
  const text = fold(question)
  return DANGER.some((w) => text.includes(w))
}
