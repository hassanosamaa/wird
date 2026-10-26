// ─────────────────────────────────────────────────────────────────────────────
// alquran.cloud v1 — Quran text API
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage'

const BASE = 'https://api.alquran.cloud/v1'

const _cache = new Map<string, { data: unknown; exp: number }>()

// Quran text never changes, so anything fetched once is kept on disk and
// served when the device is offline. A surah you have read stays readable.
const DISK_PREFIX = '@quran_cache/'

function diskKey(url: string) {
  return DISK_PREFIX + url.replace(/[^a-zA-Z0-9]/g, '_').slice(-180)
}

async function get<T>(url: string, ttl = 30 * 60_000): Promise<T> {
  const hit = _cache.get(url)
  if (hit && Date.now() < hit.exp) return hit.data as T

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data: T = await res.json()
    _cache.set(url, { data, exp: Date.now() + ttl })
    AsyncStorage.setItem(diskKey(url), JSON.stringify(data)).catch(() => {})
    return data
  } catch (networkError) {
    try {
      const raw = await AsyncStorage.getItem(diskKey(url))
      if (raw) {
        const data = JSON.parse(raw) as T
        _cache.set(url, { data, exp: Date.now() + ttl })
        return data
      }
    } catch { /* fall through to the original failure */ }
    throw networkError
  }
}

/** Surahs already stored on the device, readable with no connection. */
export async function cachedSurahIds(): Promise<number[]> {
  try {
    const keys = await AsyncStorage.getAllKeys()
    const ids = new Set<number>()
    for (const k of keys) {
      if (!k.startsWith(DISK_PREFIX)) continue
      const m = /surah_(\d+)_quran/.exec(k)
      if (m) ids.add(Number(m[1]))
    }
    return [...ids].sort((a, b) => a - b)
  } catch { return [] }
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface QuranAyah {
  number: number          // global ayah number (1–6236)
  numberInSurah: number   // ayah number within the surah
  text: string            // Arabic text (Uthmani script)
  juz: number
  manzil: number
  page: number
  ruku: number
  hizbQuarter: number
  sajda: boolean | { id: number; recommended: boolean; obligatory: boolean }
}

export interface QuranSurah {
  number: number
  name: string            // Arabic name e.g. سورة الفاتحة
  englishName: string
  englishNameTranslation: string
  numberOfAyahs: number
  revelationType: 'Meccan' | 'Medinan'
  ayahs: QuranAyah[]
}

export interface QuranPage {
  number: number
  ayahs: (QuranAyah & { surahNumber: number; surahName: string })[]
}

export interface QuranSearchResult {
  count: number
  matches: Array<{
    number: number
    text: string
    surah: { number: number; name: string; englishName: string }
    numberInSurah: number
    juz: number
    page: number
  }>
}

// ─────────────────────────────────────────────────────────────────────────────
// Functions
// ─────────────────────────────────────────────────────────────────────────────

/** Get all ayahs of a surah in Uthmani script */
export async function getQuranSurah(surahId: number): Promise<QuranSurah> {
  const r = await get<{ data: QuranSurah }>(
    `${BASE}/surah/${surahId}/quran-uthmani`,
    60 * 60_000 // 1 hour
  )
  return r.data
}

/** Get a surah with its translation (ar.muyassar = simplified Arabic) */
export async function getQuranSurahWithTranslation(
  surahId: number,
  translationEdition = 'ar.muyassar'
): Promise<{ original: QuranSurah; translation: QuranSurah }> {
  const r = await get<{ data: [QuranSurah, QuranSurah] }>(
    `${BASE}/surah/${surahId}/editions/quran-uthmani,${translationEdition}`,
    60 * 60_000
  )
  return { original: r.data[0], translation: r.data[1] }
}

/** Get a single ayah */
export async function getAyah(surahId: number, ayahNum: number): Promise<QuranAyah> {
  const r = await get<{ data: QuranAyah }>(
    `${BASE}/ayah/${surahId}:${ayahNum}/quran-uthmani`,
    60 * 60_000
  )
  return r.data
}

/** Search the Quran text */
export async function searchQuran(
  query: string,
  surahId?: number
): Promise<QuranSearchResult> {
  const scope = surahId ? String(surahId) : 'all'
  const q = encodeURIComponent(query)
  const r = await get<{ data: QuranSearchResult }>(
    `${BASE}/search/${q}/${scope}/quran-uthmani`,
    5 * 60_000
  )
  return r.data
}

/** Get a mushaf page (1–604) */
export async function getQuranPage(pageNum: number): Promise<QuranPage> {
  const r = await get<{ data: { ayahs: (QuranAyah & { surah: { number: number; name: string } })[] } }>(
    `${BASE}/page/${pageNum}/quran-uthmani`,
    60 * 60_000
  )
  return {
    number: pageNum,
    ayahs: r.data.ayahs.map((a) => ({
      ...a,
      surahNumber: a.surah.number,
      surahName: a.surah.name,
    })),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Convert number to Arabic-Indic numerals */
export function toArabicNum(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Format ayah number as ornamental ﴿٢﴾ */
export function ayahBracket(n: number): string {
  return `﴿${toArabicNum(n)}﴾`
}

/** Surahs that don't have Bismillah at start (At-Tawbah = 9) */
export const NO_BISMILLAH = new Set([9])

/** Standard Bismillah text */
export const BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'
