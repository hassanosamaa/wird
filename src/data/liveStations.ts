import type { AudioItem } from '@/data'

/**
 * إذاعة القرآن الكريم من القاهرة — live, as it goes out on air in Egypt.
 *
 * Maspero's own site carries it only inside an embedded video player, so
 * this is a public relay of it: OmniRadio's "Holy Quran Radio Cairo"
 * (listed in radio-browser.info), plain https with no redirect — the same
 * shape as the mp3quran stations that play. It is not an official Maspero
 * address and could move: if it stops, this one line is all that needs
 * changing.
 *
 * Not radiojar (`stream.radiojar.com/8s5u5tpdtwzuv`, the source most apps
 * cite): its https address redirects to plain http with a short-lived token,
 * and it would not start in the app even with cleartext allowed for it
 * (plugins/withRadioCleartext.js, still in place). Kept here as the fallback
 * to try if this relay ever dies.
 */
export const CAIRO_QURAN_RADIO_URL = 'https://radio.xecod.com/station/quran-cairo'
export const CAIRO_QURAN_RADIO_FALLBACK = 'http://stream.radiojar.com/8s5u5tpdtwzuv'

/** The station as the player takes it. */
export const CAIRO_QURAN_RADIO: AudioItem = {
  slug: 'radio-cairo-quran',
  title: 'إذاعة القرآن الكريم من القاهرة',
  sheikh: 'بث مباشر',
  category: 'lectures',
  parentId: '',
  order: 0,
  duration: 'مباشر',
  size: '—',
  description: '',
  published: true,
  version: 1,
  url: CAIRO_QURAN_RADIO_URL,
}
