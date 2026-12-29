import type { ApiReciter } from '@/api'

/**
 * Reciters mp3quran does not carry, hosted on our own R2.
 *
 * Each is shaped as the catalogue's own entries are, so every screen that
 * lists, plays or downloads a reciter takes them as they come. The files sit
 * at reciters/<name>/001.mp3 … 114.mp3, or .m4a where `ext` says so.
 *
 * Ids start at 900001, far above the catalogue's, and must not change once
 * out: favourites, the default reciter and saved files are all keyed by them.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/reciters/'

const SURAHS = Array.from({ length: 114 }, (_, i) => i + 1)
const ALL_SURAHS = SURAHS.join(',')
/** Ahmed Kaseb's recordings came without Fussilat. */
const KASEB_MISSING = [41]
/** Yousef Al-Soqir's recordings came without al-Fatiha and al-Layl. */
const SOQIR_MISSING = [1, 92]

/** Hafs, by mp3quran's riwaya ids. */
const HAFS = 1

const OWN: { rewaya: number; reciter: ApiReciter }[] = [
  {
    rewaya: HAFS,
    reciter: {
      id: 900001,
      name: 'أحمد كاسب',
      letter: 'أ',
      moshaf: [
        {
          id: 900001,
          name: 'حفص عن عاصم - مرتل',
          server: `${BASE}ahmed-kaseb/`,
          surah_total: 114 - KASEB_MISSING.length,
          moshaf_type: 11,
          surah_list: SURAHS.filter((n) => !KASEB_MISSING.includes(n)).join(','),
          ext: 'm4a',
        },
      ],
    },
  },
  {
    rewaya: HAFS,
    reciter: {
      id: 900002,
      name: 'محمد عبادة',
      letter: 'م',
      moshaf: [
        {
          id: 900002,
          name: 'حفص عن عاصم - مرتل',
          server: `${BASE}mohamed-ebada/`,
          surah_total: 114,
          moshaf_type: 11,
          surah_list: ALL_SURAHS,
          ext: 'm4a',
        },
      ],
    },
  },
  {
    rewaya: HAFS,
    reciter: {
      id: 900003,
      name: 'يوسف الصقير',
      letter: 'ي',
      moshaf: [
        {
          id: 900003,
          name: 'حفص عن عاصم - مرتل',
          server: `${BASE}yousef-alsoqir/`,
          surah_total: 114 - SOQIR_MISSING.length,
          moshaf_type: 11,
          surah_list: SURAHS.filter((n) => !SOQIR_MISSING.includes(n)).join(','),
          ext: 'm4a',
        },
      ],
    },
  },
]

/** Ours that answer the same filters the catalogue was asked with. */
export function ownReciters(params: { reciter?: number; rewaya?: number } = {}): ApiReciter[] {
  return OWN
    .filter((o) => params.rewaya == null || o.rewaya === params.rewaya)
    .filter((o) => params.reciter == null || Number(o.reciter.id) === params.reciter)
    .map((o) => o.reciter)
}
