import raw from '../assets/sahaba-links.json'
import { SAHABA } from '@/sahaba'

/**
 * How the Companions are tied to one another — family, who brought whom to
 * Islam, what they lived through side by side, and the Quran and knowledge
 * passed between them — for the map drawn round one Companion at a time.
 *
 * Each link is told both ways: `ab` is what b is to a («بنته» under Aisha
 * when Abu Bakr is in the middle), `ba` what a is to b («أبوها»).
 */
export type LinkKind = 'family' | 'islam' | 'together' | 'knowledge'

interface RawLink {
  a: string
  b: string
  kind: LinkKind
  ab: string
  ba: string
  why: string
}

export interface Neighbour {
  id: string
  kind: LinkKind
  /** What they are to the one in the middle. */
  label: string
  why: string
}

const DATA = raw as {
  short: Record<string, string>
  groups: { title: string; ids: string[] }[]
  kinds: Record<LinkKind, string>
  links: RawLink[]
}

export const KIND_NAMES = DATA.kinds
export const KIND_ORDER: LinkKind[] = ['family', 'islam', 'together', 'knowledge']

/** The name the map prints: «أبو بكر», «ابن عباس». */
export const shortName = (id: string) =>
  DATA.short[id] ?? SAHABA.find((x) => x.id === id)?.name ?? id

/** Where a Companion's story is in the list, for opening it. */
export const indexOf = (id: string) => SAHABA.findIndex((x) => x.id === id)

/** Everyone linked to `id`, the family first. */
export function neighboursOf(id: string): Neighbour[] {
  const out: Neighbour[] = []
  for (const l of DATA.links) {
    if (l.a === id) out.push({ id: l.b, kind: l.kind, label: l.ab, why: l.why })
    else if (l.b === id) out.push({ id: l.a, kind: l.kind, label: l.ba, why: l.why })
  }
  return out.sort((x, y) => KIND_ORDER.indexOf(x.kind) - KIND_ORDER.indexOf(y.kind))
}

/** The circles a Companion belongs to: «الخلفاء الراشدون» and the like. */
export const groupsOf = (id: string) => DATA.groups.filter((g) => g.ids.includes(id)).map((g) => g.title)
