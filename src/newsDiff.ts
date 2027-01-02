/** What is new in the library, worked out from what it holds and what the reader has seen. No app code here, so it can be run by itself. */

export type NewsSource = 'habib' | 'videos' | 'seerah-audio' | 'prophets' | 'sciences' | 'books'

/** One thing of its kind, two, three to ten, and eleven on, as Arabic counts them. */
export type Words = [one: string, two: string, few: string, many: string]

export interface Shelf {
  source: NewsSource
  /** What the thing belongs to: the podcast, the shelf. */
  name: string
  words: Words
  route: string
  /** The library's card it is under. */
  card: string
  items: { id: string; title: string }[]
  /** False until the server's list has been read once: what it holds is not known yet. */
  ready: boolean
}

export interface News {
  source: NewsSource
  title: string
  line: string
  route: string
  card: string
  ids: string[]
}

/** Source → the ids the reader has seen of it. None for a source not looked at yet. */
export type Seen = Partial<Record<NewsSource, string[]>>

const arabic = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

function counted(n: number, [one, two, few, many]: Words): string {
  if (n === 1) return one
  if (n === 2) return two
  return `${arabic(n)} ${n <= 10 ? few : many}`
}

/** Each shelf with something the reader has not seen, and the words that say so. */
export function newsOf(shelves: Shelf[], seen: Seen): News[] {
  const out: News[] = []
  for (const sh of shelves) {
    const had = seen[sh.source]
    if (!had || !sh.ready) continue
    const fresh = sh.items.filter((it) => !had.includes(it.id))
    if (!fresh.length) continue
    const what = counted(fresh.length, sh.words)
    out.push({
      source: sh.source,
      title: fresh.length === 1 ? `${what}: ${fresh[0].title}` : what,
      line: sh.name,
      route: sh.route,
      card: sh.card,
      ids: fresh.map((it) => it.id),
    })
  }
  return out
}

/**
 * The first look at a shelf: all it holds counts as seen, so a new reader is
 * not told that everything is new. `announce` is what came out just before
 * the app learned to tell, and is still told.
 */
export function firstLook(shelves: Shelf[], seen: Seen, announce: string[]): Seen | null {
  const missing = shelves.filter((sh) => sh.ready && !seen[sh.source])
  if (!missing.length) return null
  const next = { ...seen }
  for (const sh of missing) next[sh.source] = sh.items.map((it) => it.id).filter((id) => !announce.includes(id))
  return next
}
