import type { AudioItem } from '@/data'

/**
 * Items a list has offered to open, so the audio page can show one that is
 * not playing yet. The page only gets a slug in its address; without this it
 * could find nothing but the playing track, its queue, and saved downloads.
 */
const seen = new Map<string, { item: AudioItem; queue?: AudioItem[] }>()

export function rememberAudio(item: AudioItem, queue?: AudioItem[]) {
  seen.set(item.slug, { item, queue })
}

export function lookupAudio(slug: string) {
  return seen.get(slug)
}
