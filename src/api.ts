// ─────────────────────────────────────────────────────────────────────────────
// mp3quran.net API v3 — complete typed client with in-memory cache
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage'
import azkarData from '@/data/azkar.json'

const BASE = 'https://mp3quran.net/api/v3'
const HISN = 'https://www.hisnmuslim.com/api/ar'
const ALADHAN = 'https://api.aladhan.com/v1'

// ── Caching ───────────────────────────────────────────────────────────────────
// Two layers: an in-memory cache for the session, and a disk cache so the
// lists still render when the device is offline.

const _cache = new Map<string, { data: unknown; exp: number }>()

const DISK_PREFIX = '@api_cache/'
/** Requests slower than this are worth persisting; keeps storage small. */
const DISK_TTL = 7 * 24 * 60 * 60_000

export function clearApiCache() {
  _cache.clear()
  AsyncStorage.getAllKeys()
    .then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(DISK_PREFIX))))
    .catch(() => {})
}

function diskKey(url: string) {
  // Keys must be short and stable; the URL itself is fine but can be long.
  return DISK_PREFIX + url.replace(/[^a-zA-Z0-9]/g, '_').slice(-180)
}

async function readDisk<T>(url: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(diskKey(url))
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data: T; at: number }
    if (Date.now() - parsed.at > DISK_TTL) return null
    return parsed.data
  } catch { return null }
}

function writeDisk(url: string, data: unknown) {
  AsyncStorage.setItem(diskKey(url), JSON.stringify({ data, at: Date.now() }))
    .catch(() => {})
}

async function get<T>(url: string, ttl = 5 * 60_000): Promise<T> {
  const hit = _cache.get(url)
  if (hit && Date.now() < hit.exp) return hit.data as T

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status} — ${url}`)
    // Some upstreams (hisnmuslim.com) serve a UTF-8 BOM, which JSON.parse rejects.
    const raw = await res.text()
    const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw
    const data: T = JSON.parse(text)
    _cache.set(url, { data, exp: Date.now() + ttl })
    writeDisk(url, data)
    return data
  } catch (networkError) {
    // Offline, or the host is down — fall back to the last good response.
    const stale = await readDisk<T>(url)
    if (stale !== null) {
      _cache.set(url, { data: stale, exp: Date.now() + ttl })
      return stale
    }
    throw networkError
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Types — all fields nullable for API resilience
// ─────────────────────────────────────────────────────────────────────────────

export type Lang = 'ar' | 'eng'

// 1. Languages
export interface ApiLanguage {
  id?: string | null
  language?: string | null
  native?: string | null
  surah?: string | null
  rewayah?: string | null
  reciters?: string | null
  radios?: string | null
  tafasir?: string | null
}

// 2. Reciters / Moshaf
export interface ApiMoshaf {
  id?: number | string | null
  name?: string | null
  server?: string | null
  surah_total?: number | string | null
  moshaf_type?: number | string | null
  surah_list?: string | null // comma-separated surah numbers
}

export interface ApiReciter {
  id?: number | string | null
  name?: string | null
  letter?: string | null
  date?: string | null
  moshaf?: ApiMoshaf[] | null
}

// Backward-compat aliases used by existing screens
export type Reciter = ApiReciter
export type Riwaya = ApiRiwaya

// 3. Riwayat
export interface ApiRiwaya {
  id?: number | string | null
  name?: string | null
}

// 4. Moshaf types (response key may be "riwayat" or "moshaf")
export interface ApiMoshafType {
  id?: number | string | null
  name?: string | null
  moshaf_id?: number | string | null
  moshaf_type?: number | string | null
}

// 5. Suwar
export interface ApiSurah {
  id?: number | string | null
  name?: string | null
  start_page?: number | string | null
  end_page?: number | string | null
  makkia?: number | string | null // 1=makkiah, 0=madaniah
  type?: number | string | null
}

// 6. Radio
export interface ApiRadio {
  id?: number | string | null
  name?: string | null
  url?: string | null
  recent_date?: string | null
}
export type RadioStation = ApiRadio

// 7. Live TV
export interface ApiLiveTV {
  id?: number | string | null
  name?: string | null
  url?: string | null
}

// 8. Video types
export interface ApiVideoType {
  id?: number | string | null
  video_type?: string | null
}

// 9. Videos
export interface ApiVideo {
  id?: number | string | null
  video_type?: number | string | null
  video_url?: string | null
  video_thumb_url?: string | null
}

export interface ApiVideoReciter {
  id?: number | string | null
  reciter_name?: string | null
  videos?: ApiVideo[] | null
}

// 10. Tafasir
export interface ApiTafsirEntry {
  id?: number | string | null
  tafsir_id?: number | string | null
  name?: string | null
  url?: string | null
  sura_id?: number | string | null
}

export interface ApiTafsir {
  name?: string | null
  soar?: ApiTafsirEntry[] | null
}

/** An entry in the `/tafasir` edition list. */
export interface ApiTafsirEdition {
  id?: number | string | null
  name?: string | null
  url?: string | null
}

// 11. Ayat timing
export interface ApiAyatReader {
  id?: number | string | null
  name?: string | null
  rewaya?: string | null
  folder_url?: string | null
}

export interface ApiAyatSurah {
  id?: number | string | null
  name?: string | null
}

export interface ApiAyatTiming {
  ayah?: number | string | null
  start_time?: number | string | null // milliseconds
  end_time?: number | string | null   // milliseconds
  page?: string | null
  x?: string | null
  y?: string | null
  polygon?: string | null
}

// External
export interface PrayerTimings {
  Fajr: string; Sunrise: string; Dhuhr: string
  Asr: string; Maghrib: string; Isha: string
  /** Also returned, and used where it saves working something out. */
  Imsak?: string; Midnight?: string; Lastthird?: string
}

/** A day of prayer times with the calendar and the authority behind them. */
export interface PrayerDay {
  timings: PrayerTimings
  /** "21-05-1448" and the month name, as the API gives them. */
  hijri: string
  hijriMonth: string
  gregorian: string
  /** The calculation authority these times came from. */
  method: string
  timezone: string
}

/** Where the times are reckoned for. */
export interface PrayerPlace {
  city: string
  country: string
  label: string
}

/**
 * The places on offer.
 *
 * A fixed list rather than the device location: reading the location needs
 * a native module the app does not carry, and adding one means every reader
 * reinstalling. A city is close enough — prayer times move by a minute or
 * two across a city, not across a list.
 */
export const PRAYER_PLACES: PrayerPlace[] = [
  { city: 'Cairo', country: 'EG', label: 'القاهرة' },
  { city: 'Alexandria', country: 'EG', label: 'الإسكندرية' },
  { city: 'Giza', country: 'EG', label: 'الجيزة' },
  { city: 'Mecca', country: 'SA', label: 'مكة المكرمة' },
  { city: 'Medina', country: 'SA', label: 'المدينة المنورة' },
  { city: 'Riyadh', country: 'SA', label: 'الرياض' },
  { city: 'Jeddah', country: 'SA', label: 'جدة' },
  { city: 'Dubai', country: 'AE', label: 'دبي' },
  { city: 'Abu Dhabi', country: 'AE', label: 'أبو ظبي' },
  { city: 'Doha', country: 'QA', label: 'الدوحة' },
  { city: 'Kuwait City', country: 'KW', label: 'الكويت' },
  { city: 'Manama', country: 'BH', label: 'المنامة' },
  { city: 'Muscat', country: 'OM', label: 'مسقط' },
  { city: 'Amman', country: 'JO', label: 'عمّان' },
  { city: 'Jerusalem', country: 'PS', label: 'القدس' },
  { city: 'Gaza', country: 'PS', label: 'غزة' },
  { city: 'Beirut', country: 'LB', label: 'بيروت' },
  { city: 'Damascus', country: 'SY', label: 'دمشق' },
  { city: 'Baghdad', country: 'IQ', label: 'بغداد' },
  { city: 'Sanaa', country: 'YE', label: 'صنعاء' },
  { city: 'Khartoum', country: 'SD', label: 'الخرطوم' },
  { city: 'Tripoli', country: 'LY', label: 'طرابلس' },
  { city: 'Tunis', country: 'TN', label: 'تونس' },
  { city: 'Algiers', country: 'DZ', label: 'الجزائر' },
  { city: 'Casablanca', country: 'MA', label: 'الدار البيضاء' },
  { city: 'Rabat', country: 'MA', label: 'الرباط' },
  { city: 'Istanbul', country: 'TR', label: 'إسطنبول' },
  { city: 'London', country: 'GB', label: 'لندن' },
  { city: 'Paris', country: 'FR', label: 'باريس' },
  { city: 'Berlin', country: 'DE', label: 'برلين' },
  { city: 'New York', country: 'US', label: 'نيويورك' },
  { city: 'Toronto', country: 'CA', label: 'تورنتو' },
]

/** The calculation authorities worth offering, by the API's own ids. */
export const PRAYER_METHODS: { id: number; label: string }[] = [
  { id: 5, label: 'الهيئة المصرية العامة للمساحة' },
  { id: 4, label: 'أم القرى، مكة المكرمة' },
  { id: 3, label: 'رابطة العالم الإسلامي' },
  { id: 8, label: 'جامعة العلوم الإسلامية، كراتشي' },
  { id: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية' },
  { id: 13, label: 'ديانة، تركيا' },
  { id: 1, label: 'جامعة العلوم الإسلامية، كراتشي (حنفي)' },
]

// hisnmuslim.com returns SCREAMING_CASE keys, and wraps both payloads in a
// single object keyed by an Arabic string ("العربية" for the category list, the
// category title for a detail). The helpers below unwrap that first value.
export interface AzkarCategory {
  ID: number
  TITLE: string
  AUDIO_URL?: string
  TEXT?: string
}

export interface AzkarItem {
  ID: number
  ARABIC_TEXT: string
  REPEAT: number
  AUDIO?: string
  TRANSLATED_TEXT?: string
  LANGUAGE_ARABIC_TRANSLATED_TEXT?: string
  /** Virtue / reward text, present on some entries. */
  FADL?: string
}

export interface AzkarDetail {
  title: string
  items: AzkarItem[]
}

interface BundledAzkarCategory {
  ID: number
  TITLE: string
  items: AzkarItem[]
}

const BUNDLED_AZKAR = azkarData as BundledAzkarCategory[]

// ─────────────────────────────────────────────────────────────────────────────
// Endpoint functions
// ─────────────────────────────────────────────────────────────────────────────

/** GET /languages */
export async function getLanguages(): Promise<ApiLanguage[]> {
  const r = await get<{ language?: ApiLanguage[] }>(`${BASE}/languages`)
  return r?.language ?? []
}

/** GET /reciters */
export async function getReciters(params: {
  language?: Lang
  reciter?: number
  rewaya?: number
  sura?: number
  last_updated_date?: string
} = {}): Promise<ApiReciter[]> {
  const q = new URLSearchParams()
  if (params.language) q.set('language', params.language)
  if (params.reciter != null) q.set('reciter', String(params.reciter))
  if (params.rewaya != null) q.set('rewaya', String(params.rewaya))
  if (params.sura != null) q.set('sura', String(params.sura))
  if (params.last_updated_date) q.set('last_updated_date', params.last_updated_date)
  const r = await get<{ reciters?: ApiReciter[] }>(`${BASE}/reciters?${q}`)
  return r?.reciters ?? []
}

/** GET /recent_reads */
export async function getRecentReads(language: Lang = 'ar'): Promise<ApiReciter[]> {
  const r = await get<{ reciters?: ApiReciter[] }>(
    `${BASE}/recent_reads?language=${language}`
  )
  return r?.reciters ?? []
}

/** GET /riwayat */
export async function getRiwayat(language: Lang = 'ar'): Promise<ApiRiwaya[]> {
  const r = await get<{ riwayat?: ApiRiwaya[] }>(`${BASE}/riwayat?language=${language}`)
  return r?.riwayat ?? []
}

/** GET /moshaf — response key may be "riwayat" or "moshaf" */
export async function getMoshafTypes(language: Lang = 'ar'): Promise<ApiMoshafType[]> {
  const r = await get<{ riwayat?: ApiMoshafType[]; moshaf?: ApiMoshafType[] }>(
    `${BASE}/moshaf?language=${language}`
  )
  return r?.riwayat ?? r?.moshaf ?? []
}

/** GET /suwar */
export async function getSuwar(language: Lang = 'ar'): Promise<ApiSurah[]> {
  const r = await get<{ suwar?: ApiSurah[] }>(`${BASE}/suwar?language=${language}`)
  return r?.suwar ?? []
}

/** GET /radios */
export async function getRadios(params: {
  language?: Lang; radio_id?: number
} = {}): Promise<ApiRadio[]> {
  const q = new URLSearchParams()
  if (params.language) q.set('language', params.language)
  if (params.radio_id != null) q.set('radio_id', String(params.radio_id))
  const r = await get<{ radios?: ApiRadio[] }>(`${BASE}/radios?${q}`)
  return r?.radios ?? []
}

/** GET /live-tv */
export async function getLiveTV(language: Lang = 'ar'): Promise<ApiLiveTV[]> {
  const r = await get<{ livetv?: ApiLiveTV[] }>(`${BASE}/live-tv?language=${language}`)
  return r?.livetv ?? []
}

/** GET /video_types */
export async function getVideoTypes(language: Lang = 'ar'): Promise<ApiVideoType[]> {
  const r = await get<{ video_types?: ApiVideoType[] }>(
    `${BASE}/video_types?language=${language}`
  )
  return r?.video_types ?? []
}

/** GET /videos */
export async function getVideos(language: Lang = 'ar'): Promise<ApiVideoReciter[]> {
  const r = await get<{ videos?: ApiVideoReciter[] }>(`${BASE}/videos?language=${language}`)
  return r?.videos ?? []
}

/**
 * GET /tafasir — the list of available tafsir editions.
 * Returns `{ tafasir: [{ id, name, url }] }`.
 */
export async function getTafasirEditions(language: Lang = 'ar'): Promise<ApiTafsirEdition[]> {
  const r = await get<{ tafasir?: ApiTafsirEdition[] }>(
    `${BASE}/tafasir?language=${language}`,
    60 * 60_000,
  )
  return Array.isArray(r?.tafasir) ? r.tafasir : []
}

/**
 * GET /tafsir — the recordings of one edition.
 *
 * Note the endpoint is `tafsir` (singular); `tafasir` returns the edition list
 * instead, which is why passing only `sura` used to come back empty.
 * `soar` is an array when no `sura` filter is given, and an object keyed by
 * sura id when one is — both shapes are flattened here.
 */
export async function getTafsir(params: {
  tafsir?: number; sura?: number; language?: Lang
} = {}): Promise<ApiTafsir | null> {
  const q = new URLSearchParams()
  if (params.tafsir != null) q.set('tafsir', String(params.tafsir))
  if (params.sura != null) q.set('sura', String(params.sura))
  if (params.language) q.set('language', params.language)

  const r = await get<{ tafasir?: { name?: string | null; soar?: unknown } }>(
    `${BASE}/tafsir?${q}`,
    60 * 60_000,
  )
  const payload = r?.tafasir
  if (!payload) return null

  return { name: payload.name ?? null, soar: flattenSoar(payload.soar) }
}

/** `soar` arrives as an array, or as `{ "<suraId>": Entry[] }`. */
function flattenSoar(soar: unknown): ApiTafsirEntry[] {
  if (Array.isArray(soar)) return soar as ApiTafsirEntry[]
  if (soar && typeof soar === 'object') {
    return Object.values(soar as Record<string, unknown>)
      .flatMap((v) => (Array.isArray(v) ? (v as ApiTafsirEntry[]) : []))
  }
  return []
}

/** GET /ayat_timing/reads — returns array directly */
export async function getAyatReaders(): Promise<ApiAyatReader[]> {
  const r = await get<ApiAyatReader[]>(`${BASE}/ayat_timing/reads`)
  return Array.isArray(r) ? r : []
}

/** GET /ayat_timing/soar?read= — returns array directly */
export async function getAyatSuwar(readId: number): Promise<ApiAyatSurah[]> {
  const r = await get<ApiAyatSurah[]>(`${BASE}/ayat_timing/soar?read=${readId}`)
  return Array.isArray(r) ? r : []
}

/** GET /ayat_timing?surah=&read= — returns array directly; times in ms */
export async function getAyatTiming(surahId: number, readId: number): Promise<ApiAyatTiming[]> {
  const r = await get<ApiAyatTiming[]>(
    `${BASE}/ayat_timing?surah=${surahId}&read=${readId}`,
    60 * 60_000 // 1 hour
  )
  return Array.isArray(r) ? r : []
}

// ── External APIs ─────────────────────────────────────────────────────────────

interface AladhanDay {
  timings?: PrayerTimings
  date?: {
    readable?: string
    hijri?: { date?: string; month?: { ar?: string }; year?: string }
  }
  meta?: { timezone?: string; method?: { name?: string } }
}

/**
 * A day of prayer times for one city.
 *
 * Cached for an hour: the times for a given day do not change, and the hour
 * only matters around midnight when the day turns over.
 */
export async function getPrayerDay(
  city = 'Cairo',
  country = 'EG',
  method = 5,
): Promise<PrayerDay | null> {
  try {
    const r = await get<{ data?: AladhanDay }>(
      `${ALADHAN}/timingsByCity?city=${encodeURIComponent(city)}`
      + `&country=${encodeURIComponent(country)}&method=${method}`,
      60 * 60_000,
    )
    const d = r?.data
    if (!d?.timings) return null

    return {
      timings: d.timings,
      hijri: d.date?.hijri?.date ?? '',
      hijriMonth: d.date?.hijri?.month?.ar ?? '',
      gregorian: d.date?.readable ?? '',
      method: d.meta?.method?.name ?? '',
      timezone: d.meta?.timezone ?? '',
    }
  } catch { return null }
}

/** Just the times, for the callers that only need those. */
export async function getPrayerTimes(
  city = 'Cairo',
  country = 'EG',
  method = 5,
): Promise<PrayerTimings | null> {
  return (await getPrayerDay(city, country, method))?.timings ?? null
}

/** Pull the first array value out of hisnmuslim's Arabic-keyed envelope. */
function unwrapHisn<T>(payload: unknown): { key: string; items: T[] } {
  if (Array.isArray(payload)) return { key: '', items: payload as T[] }
  if (payload && typeof payload === 'object') {
    for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
      if (Array.isArray(value)) return { key, items: value as T[] }
    }
  }
  return { key: '', items: [] }
}

/**
 * Azkar ship with the app (`src/data/azkar.json`, the full 132 categories).
 * The text is fixed scripture, so the bundle is the source of truth: the
 * screens open instantly and work with no connection at all. The network is
 * only consulted when a category is somehow missing from the bundle.
 */
export async function getAzkarCategories(): Promise<AzkarCategory[]> {
  const bundled = BUNDLED_AZKAR.map(({ ID, TITLE }) => ({ ID, TITLE }))
  if (bundled.length > 0) return bundled

  try {
    const r = await get<unknown>(`${HISN}/husn_ar.json`, 60 * 60_000)
    return unwrapHisn<AzkarCategory>(r).items.filter((c) => c?.TITLE)
  } catch { return [] }
}

export async function getAzkarDetail(id: number): Promise<AzkarDetail | null> {
  const bundled = BUNDLED_AZKAR.find((c) => Number(c.ID) === Number(id))
  if (bundled && bundled.items.length > 0) {
    return { title: bundled.TITLE, items: bundled.items }
  }

  try {
    const r = await get<unknown>(`${HISN}/${id}.json`, 60 * 60_000)
    const { key, items } = unwrapHisn<AzkarItem>(r)
    if (items.length === 0) return null
    return { title: key, items: items.map(secureAudio) }
  } catch { return null }
}

/** Android blocks cleartext traffic; the host serves the same file over TLS. */
function secureAudio(item: AzkarItem): AzkarItem {
  if (item.AUDIO?.startsWith('http://')) {
    return { ...item, AUDIO: 'https://' + item.AUDIO.slice('http://'.length) }
  }
  return item
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Build MP3 URL: {server}{padded_surahNum}.mp3 */
export function buildSurahUrl(server: string, surahNum: number): string {
  const s = server.endsWith('/') ? server : `${server}/`
  return `${s}${String(surahNum).padStart(3, '0')}.mp3`
}

/** Parse surah_list CSV string → sorted number[] */
export function parseSurahList(surahList?: string | null): number[] {
  if (!surahList) return []
  return surahList
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n))
    .sort((a, b) => a - b)
}

/** Arabic names for all 114 surahs */
export const SURAH_NAMES: Record<number, string> = {
  1:'الفاتحة',2:'البقرة',3:'آل عمران',4:'النساء',5:'المائدة',
  6:'الأنعام',7:'الأعراف',8:'الأنفال',9:'التوبة',10:'يونس',
  11:'هود',12:'يوسف',13:'الرعد',14:'إبراهيم',15:'الحجر',
  16:'النحل',17:'الإسراء',18:'الكهف',19:'مريم',20:'طه',
  21:'الأنبياء',22:'الحج',23:'المؤمنون',24:'النور',25:'الفرقان',
  26:'الشعراء',27:'النمل',28:'القصص',29:'العنكبوت',30:'الروم',
  31:'لقمان',32:'السجدة',33:'الأحزاب',34:'سبأ',35:'فاطر',
  36:'يس',37:'الصافات',38:'ص',39:'الزمر',40:'غافر',
  41:'فصلت',42:'الشورى',43:'الزخرف',44:'الدخان',45:'الجاثية',
  46:'الأحقاف',47:'محمد',48:'الفتح',49:'الحجرات',50:'ق',
  51:'الذاريات',52:'الطور',53:'النجم',54:'القمر',55:'الرحمن',
  56:'الواقعة',57:'الحديد',58:'المجادلة',59:'الحشر',60:'الممتحنة',
  61:'الصف',62:'الجمعة',63:'المنافقون',64:'التغابن',65:'الطلاق',
  66:'التحريم',67:'الملك',68:'القلم',69:'الحاقة',70:'المعارج',
  71:'نوح',72:'الجن',73:'المزمل',74:'المدثر',75:'القيامة',
  76:'الإنسان',77:'المرسلات',78:'النبأ',79:'النازعات',80:'عبس',
  81:'التكوير',82:'الانفطار',83:'المطففين',84:'الانشقاق',85:'البروج',
  86:'الطارق',87:'الأعلى',88:'الغاشية',89:'الفجر',90:'البلد',
  91:'الشمس',92:'الليل',93:'الضحى',94:'الشرح',95:'التين',
  96:'العلق',97:'القدر',98:'البينة',99:'الزلزلة',100:'العاديات',
  101:'القارعة',102:'التكاثر',103:'العصر',104:'الهمزة',105:'الفيل',
  106:'قريش',107:'الماعون',108:'الكوثر',109:'الكافرون',110:'النصر',
  111:'المسد',112:'الإخلاص',113:'الفلق',114:'الناس',
}
