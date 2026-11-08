// ─────────────────────────────────────────────────────────────────────────────
// alquran.cloud v1 — Quran text API
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  readOfflineJuz, readOfflineJuzTajweed, readOfflineSurah, readOfflineTafsir,
  readOfflineTajweed,
} from '@/services/offlineQuran'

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

/**
 * Cleans up the two quirks of the quran-uthmani edition: a stray byte-order
 * mark, and the Bismillah duplicated onto the first verse. Al-Fatihah counts
 * the Bismillah as a verse and At-Tawbah has none, so both keep theirs.
 */
function normaliseSurah(surah: QuranSurah): QuranSurah {
  // The edition ships a byte-order mark on the opening ayah of some surahs.
  // It is invisible but it still counts as a character to layout and search.
  const ayahs = surah.ayahs.map((a) => ({ ...a, text: a.text.replace(/^\uFEFF/u, '') }))

  const keepBismillah = surah.number === 1 || NO_BISMILLAH.has(surah.number)
  if (!keepBismillah && ayahs[0]) {
    ayahs[0] = { ...ayahs[0], text: stripLeadingBismillah(ayahs[0].text) }
  }
  return { ...surah, ayahs }
}

/** Get all ayahs of a surah in Uthmani script */
export async function getQuranSurah(surahId: number): Promise<QuranSurah> {
  // The full download, when there is one, is consulted ahead of the network:
  // it is already complete, so there is nothing a request could add.
  const stored = await readOfflineSurah(surahId)
  if (stored) return normaliseSurah(stored)

  const r = await get<{ data: QuranSurah }>(
    `${BASE}/surah/${surahId}/quran-uthmani`,
    60 * 60_000 // 1 hour
  )
  return normaliseSurah(r.data)
}

/**
 * The same surah in the tajweed edition, where each verse carries the rules of
 * recitation as bracket markup — see `src/tajweed.ts` for the notation.
 *
 * Returned keyed by ayah number rather than as a surah: the reader already
 * holds the Uthmani text, and everything but the glyphs — timing, bookmarks,
 * sharing, search — goes on reading from that. This is only the ink.
 *
 * Unlike quran-uthmani this edition does not repeat the Bismillah onto the
 * opening verse, so there is nothing to trim off the front.
 */
export async function getSurahTajweed(surahId: number): Promise<Record<number, string>> {
  const stored = await readOfflineTajweed(surahId)
  if (stored) return stored

  const r = await get<{ data: QuranSurah }>(
    `${BASE}/surah/${surahId}/quran-tajweed`,
    60 * 60_000
  )
  const byAyah: Record<number, string> = {}
  for (const a of r.data.ayahs) {
    byAyah[a.numberInSurah] = a.text.replace(/^\uFEFF/u, '')
  }
  return byAyah
}

/** An ayah pulled from a juz, which spans surahs and so carries its own. */
export interface QuranJuzAyah extends QuranAyah {
  surahNumber: number
  surahName: string
}

/**
 * Every ayah of a juz, in order.
 *
 * A hizb and a quarter are read out of this rather than fetched on their
 * own: a juz is exactly two hizbs and eight quarters, so one request covers
 * any of the three, and moving between them costs nothing once it is cached.
 */
export async function getJuzAyahs(juz: number): Promise<QuranJuzAyah[]> {
  const stored = await readOfflineJuz(juz)
  if (stored?.length) return stored

  const r = await get<{ data: { ayahs: (QuranAyah & {
    surah?: { number?: number; name?: string }
  })[] } }>(
    `${BASE}/juz/${juz}/quran-uthmani`,
    60 * 60_000
  )
  return (r.data?.ayahs ?? []).map((a) => ({
    ...a,
    text: a.text.replace(/^\uFEFF/u, ''),
    surahNumber: Number(a.surah?.number ?? 0),
    surahName: (a.surah?.name ?? '').replace(/^سُورَةُ\s*/u, '').trim(),
  }))
}

/** The same juz in the tajweed edition, keyed by global ayah number. */
export async function getJuzTajweed(juz: number): Promise<Record<number, string>> {
  const stored = await readOfflineJuzTajweed(juz)
  if (stored && Object.keys(stored).length) return stored

  const r = await get<{ data: { ayahs: { number: number; text: string }[] } }>(
    `${BASE}/juz/${juz}/quran-tajweed`,
    60 * 60_000
  )
  const out: Record<number, string> = {}
  for (const a of r.data?.ayahs ?? []) out[a.number] = a.text.replace(/^﻿/u, '')
  return out
}

/** The eight quarters of a juz, as hizb-quarter numbers (1-240). */
export function juzOfHizb(hizb: number): number {
  return Math.ceil(hizb / 2)
}

/** The juz a hizb-quarter falls in. */
export function juzOfQuarter(quarter: number): number {
  return Math.ceil(quarter / 8)
}

/** The quarter numbers a hizb covers, inclusive. */
export function quartersOfHizb(hizb: number): [number, number] {
  return [(hizb - 1) * 4 + 1, hizb * 4]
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
  return {
    original: normaliseSurah(r.data[0]),
    translation: normaliseSurah(r.data[1]),
  }
}

/** Get a single ayah */
export async function getAyah(surahId: number, ayahNum: number): Promise<QuranAyah> {
  const r = await get<{ data: QuranAyah }>(
    `${BASE}/ayah/${surahId}:${ayahNum}/quran-uthmani`,
    60 * 60_000
  )
  return r.data
}

/**
 * Tafsir for one ayah. The default edition is Al-Muyassar, the same one the
 * surah view pairs with the text, so both read alike.
 */
export async function getAyahTafsir(
  surahId: number,
  ayahNum: number,
  edition = 'ar.muyassar'
): Promise<string> {
  // Only the edition the full download carries can be answered from disk; any
  // other still goes out to the network.
  if (edition === 'ar.muyassar') {
    const stored = await readOfflineTafsir(surahId, ayahNum)
    if (stored) return stored
  }

  const r = await get<{ data?: { text?: string } }>(
    `${BASE}/ayah/${surahId}:${ayahNum}/${edition}`,
    60 * 60_000
  )
  return r.data?.text?.trim() ?? ''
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

/**
 * The quran-uthmani edition glues the Bismillah onto the first ayah of every
 * surah but Al-Fatihah (where it is a verse in its own right) and At-Tawbah
 * (where it is absent). The reader prints it once as a heading, so it has to
 * come off the verse text or it shows up twice.
 */

/** Harakat, superscript alef and the Quranic annotation marks. */
const ARABIC_MARKS = /[ً-ٰٟۖ-ۭـ]/gu

/** A mark or a space: what can trail the last letter of a word. */
const TRAILING_AFTER_WORD = /[\u064B-\u065F\u0670\u06D6-\u06ED\s]/u

/** Alef wasla and the hamza forms all normalise to a bare alef. */
function letterSkeleton(text: string): string {
  return text
    .replace(ARABIC_MARKS, '')
    .replace(/[آأإٱ]/gu, 'ا')
    .replace(/\s+/gu, '')
}

const BISMILLAH_SKELETON = letterSkeleton(
  'بسم الله الرحمن الرحيم'
)

/**
 * Cuts a leading Bismillah off an ayah. Editions differ in their diacritics
 * and alef forms, so the comparison runs on the letter skeleton and the cut
 * is made at the original offset that produced it.
 */
export function stripLeadingBismillah(text: string): string {
  let skeleton = ''
  for (let i = 0; i < text.length; i++) {
    skeleton = letterSkeleton(text.slice(0, i + 1))
    if (skeleton.length > BISMILLAH_SKELETON.length) return text
    if (skeleton === BISMILLAH_SKELETON) {
      // The skeleton completes on the final consonant, so the marks still
      // hanging off it and the space that follows are consumed before the cut.
      let end = i + 1
      while (end < text.length && TRAILING_AFTER_WORD.test(text[end])) end++
      return text.slice(end)
    }
  }
  return text
}

/** Surahs that don't have Bismillah at start (At-Tawbah = 9) */
export const NO_BISMILLAH = new Set([9])

/** Standard Bismillah text */
export const BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'
