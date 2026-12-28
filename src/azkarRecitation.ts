import type { AudioItem } from '@/data'
import { AZKAR_EVENING_ID, AZKAR_MORNING_ID } from '@/api'
import { offerDownload } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'

/**
 * The one continuous recording of the morning and of the evening adhkar.
 *
 * They used to travel inside the app, fifteen megabytes that every install
 * carried whether it listened or not. Now they sit beside the seerah's videos
 * on the server: the first listen streams one and offers to keep it on the
 * phone, and once kept it plays from there, with no network.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/recitation'

const FILES: Partial<Record<number, string>> = {
  [AZKAR_MORNING_ID]: `${BASE}/morning.m4a`,
  [AZKAR_EVENING_ID]: `${BASE}/evening.m4a`,
}

export function hasFullRecitation(id: number): boolean {
  return !!FILES[id]
}

/** The recording as the player takes it, or null for a set without one. */
export function fullRecitationItem(id: number, title: string): AudioItem | null {
  const url = FILES[id]
  if (!url) return null
  return {
    slug: `azkar-full-${id}`,
    title,
    sheikh: 'تلاوة كاملة',
    category: 'lectures',
    parentId: '',
    order: 0,
    // Not 'مباشر': that would make the player treat it as a live stream.
    duration: '—',
    size: '—',
    description: '',
    published: true,
    version: 1,
    url,
  }
}

/**
 * Plays it, and the first time offers to keep a copy on the phone so the next
 * listen needs no network. Said no to, it is only streamed. `player` is the app's player context.
 */
export function playFullRecitation(
  player: { play: (item: AudioItem) => void; download: (item: AudioItem, opts?: { asked?: boolean }) => Promise<boolean>; downloaded: Set<string> },
  item: AudioItem,
): void {
  player.play(item)
  if (player.downloaded.has(item.slug) || !canStoreFiles()) return
  void offerDownload(item.slug, {
    what: `«${item.title}»`,
    url: item.url,
    note: 'لو مش عايز تحمّلها، هتفضل تسمعها بالنت عادي.',
  }).then((ok) => (ok ? player.download(item, { asked: true }) : false)).catch(() => {})
}
