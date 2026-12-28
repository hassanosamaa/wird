import type { AudioItem } from '@/data'
import { getRadios, type RadioStation } from '@/api'
import { CAIRO_QURAN_RADIO } from '@/data/liveStations'

/** Cairo's Quran radio as a station; `radioItem` gives it the slug the home card plays it by. */
const CAIRO: RadioStation = {
  id: CAIRO_QURAN_RADIO.slug.replace(/^radio-/, ''),
  name: CAIRO_QURAN_RADIO.title,
  url: CAIRO_QURAN_RADIO.url,
}

/** Every station, in the order of the list and of the radio's scale: Cairo first. */
export async function getStations(): Promise<RadioStation[]> {
  return [CAIRO, ...(await getRadios())]
}

/** A station as the player takes it. */
export function radioItem(st: RadioStation): AudioItem {
  return {
    slug: `radio-${st.id}`, title: st.name ?? 'إذاعة', sheikh: 'بث مباشر', category: 'lectures',
    parentId: '', order: 0, duration: 'مباشر', size: '—',
    description: '', published: true, version: 1, url: st.url ?? '',
  }
}

/** The station's id out of the player's slug; null for anything else. */
export function radioIdOf(slug?: string | null): string | null {
  return /^radio-(.+)$/.exec(slug ?? '')?.[1] ?? null
}
