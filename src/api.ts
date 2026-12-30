// ─────────────────────────────────────────────────────────────────────────────
// mp3quran.net API v3 — complete typed client with in-memory cache
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage'
import azkarData from '@/data/azkar.json'
import surahsData from '@/data/surahs.json'
import { ownReciters } from '@/data/ownReciters'
import { duasIn } from '@/duas'
import { tuned } from '@/prayerTune'
import { usePrayerSettings } from '@/store/prayer'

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
  /** Our own recitations only: what their files are. The catalogue's are all mp3. */
  ext?: 'mp3' | 'm4a'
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

/**
 * A place given by the phone's own position rather than a city: kept in the
 * `city` field as «@lat,lng», so every caller that passes a city passes it
 * unchanged, and only the addresses below need know.
 */
export const atCoords = (lat: number, lng: number) => `@${lat.toFixed(4)},${lng.toFixed(4)}`
function coordsOf(city: string): [string, string] | null {
  if (!city.startsWith('@')) return null
  const [lat, lng] = city.slice(1).split(',')
  return lat && lng ? [lat, lng] : null
}
/** The address of a day's times, by city or by position. */
function dayUrl(date: string, city: string, country: string, method: number) {
  const c = coordsOf(city)
  return c
    ? `${ALADHAN}/timings/${date}?latitude=${c[0]}&longitude=${c[1]}&method=${method}`
    : `${ALADHAN}/timingsByCity/${date}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=${method}`
}
/** The address of a month's times, by city or by position. */
function monthUrl(year: number, month: number, city: string, country: string, method: number) {
  const c = coordsOf(city)
  return c
    ? `${ALADHAN}/calendar/${year}/${month}?latitude=${c[0]}&longitude=${c[1]}&method=${method}`
    : `${ALADHAN}/calendarByCity/${year}/${month}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=${method}`
}

/** Where the times are reckoned for. */
export interface PrayerPlace {
  city: string
  country: string
  label: string
  /** Where it is, for the qibla. */
  lat: number
  lng: number
}

/**
 * The cities on offer, for a reader who would rather pick one than give the
 * phone's position (which the prayer page also offers, «موقعي الحالي»).
 */
export const PRAYER_PLACES: PrayerPlace[] = [
  { city: 'Cairo', country: 'EG', label: 'القاهرة', lat: 30.0626, lng: 31.2497 },
  { city: 'Alexandria', country: 'EG', label: 'الإسكندرية', lat: 31.2018, lng: 29.9158 },
  { city: 'Giza', country: 'EG', label: 'الجيزة', lat: 30.0094, lng: 31.2086 },
  { city: 'Shubra El Kheima', country: 'EG', label: 'القليوبية · شبرا الخيمة', lat: 30.1251, lng: 31.2505 },
  { city: 'Tanta', country: 'EG', label: 'الغربية · طنطا', lat: 30.7885, lng: 31.0019 },
  { city: 'Mansoura', country: 'EG', label: 'الدقهلية · المنصورة', lat: 31.0409, lng: 31.3785 },
  { city: 'Zagazig', country: 'EG', label: 'الشرقية · الزقازيق', lat: 30.5877, lng: 31.5020 },
  { city: 'Damanhur', country: 'EG', label: 'البحيرة · دمنهور', lat: 31.0341, lng: 30.4682 },
  { city: 'Kafr El Sheikh', country: 'EG', label: 'كفر الشيخ', lat: 31.1117, lng: 30.9399 },
  { city: 'Shibin El Kom', country: 'EG', label: 'المنوفية · شبين الكوم', lat: 30.5526, lng: 31.0090 },
  { city: 'Damietta', country: 'EG', label: 'دمياط', lat: 31.4165, lng: 31.8133 },
  { city: 'Port Said', country: 'EG', label: 'بورسعيد', lat: 31.2653, lng: 32.3019 },
  { city: 'Ismailia', country: 'EG', label: 'الإسماعيلية', lat: 30.6043, lng: 32.2722 },
  { city: 'Suez', country: 'EG', label: 'السويس', lat: 29.9737, lng: 32.5263 },
  { city: 'Faiyum', country: 'EG', label: 'الفيوم', lat: 29.3084, lng: 30.8428 },
  { city: 'Beni Suef', country: 'EG', label: 'بني سويف', lat: 29.0744, lng: 31.0979 },
  { city: 'Minya', country: 'EG', label: 'المنيا', lat: 28.0919, lng: 30.7581 },
  { city: 'Asyut', country: 'EG', label: 'أسيوط', lat: 27.1810, lng: 31.1837 },
  { city: 'Sohag', country: 'EG', label: 'سوهاج', lat: 26.5570, lng: 31.6948 },
  { city: 'Qena', country: 'EG', label: 'قنا', lat: 26.1551, lng: 32.7160 },
  { city: 'Luxor', country: 'EG', label: 'الأقصر', lat: 25.6989, lng: 32.6421 },
  { city: 'Aswan', country: 'EG', label: 'أسوان', lat: 24.0908, lng: 32.8994 },
  { city: 'Hurghada', country: 'EG', label: 'البحر الأحمر · الغردقة', lat: 27.2574, lng: 33.8129 },
  { city: 'Marsa Matruh', country: 'EG', label: 'مطروح', lat: 31.3529, lng: 27.2372 },
  { city: 'Arish', country: 'EG', label: 'شمال سيناء · العريش', lat: 31.1316, lng: 33.7984 },
  { city: 'Sharm El Sheikh', country: 'EG', label: 'جنوب سيناء · شرم الشيخ', lat: 27.9158, lng: 34.3299 },
  { city: 'Mecca', country: 'SA', label: 'مكة المكرمة', lat: 21.4266, lng: 39.8256 },
  { city: 'Medina', country: 'SA', label: 'المدينة المنورة', lat: 24.4686, lng: 39.6142 },
  { city: 'Riyadh', country: 'SA', label: 'الرياض', lat: 24.6877, lng: 46.7219 },
  { city: 'Jeddah', country: 'SA', label: 'جدة', lat: 21.4901, lng: 39.1862 },
  { city: 'Dammam', country: 'SA', label: 'الدمام', lat: 26.4344, lng: 50.1033 },
  { city: 'Taif', country: 'SA', label: 'الطائف', lat: 21.2703, lng: 40.4158 },
  { city: 'Tabuk', country: 'SA', label: 'تبوك', lat: 28.3998, lng: 36.5715 },
  { city: 'Abha', country: 'SA', label: 'أبها', lat: 18.2164, lng: 42.5053 },
  { city: 'Dubai', country: 'AE', label: 'دبي', lat: 25.0772, lng: 55.3093 },
  { city: 'Abu Dhabi', country: 'AE', label: 'أبو ظبي', lat: 24.4512, lng: 54.3970 },
  { city: 'Sharjah', country: 'AE', label: 'الشارقة', lat: 25.3342, lng: 55.4122 },
  { city: 'Doha', country: 'QA', label: 'الدوحة', lat: 25.2855, lng: 51.5310 },
  { city: 'Kuwait City', country: 'KW', label: 'الكويت', lat: 29.3670, lng: 47.9743 },
  { city: 'Manama', country: 'BH', label: 'المنامة', lat: 26.2279, lng: 50.5857 },
  { city: 'Muscat', country: 'OM', label: 'مسقط', lat: 23.5841, lng: 58.4078 },
  { city: 'Amman', country: 'JO', label: 'عمّان', lat: 31.9552, lng: 35.9450 },
  { city: 'Jerusalem', country: 'PS', label: 'القدس', lat: 31.7834, lng: 35.2339 },
  { city: 'Gaza', country: 'PS', label: 'غزة', lat: 31.5016, lng: 34.4667 },
  { city: 'Beirut', country: 'LB', label: 'بيروت', lat: 33.8933, lng: 35.5016 },
  { city: 'Damascus', country: 'SY', label: 'دمشق', lat: 33.5102, lng: 36.2913 },
  { city: 'Aleppo', country: 'SY', label: 'حلب', lat: 36.2012, lng: 37.1612 },
  { city: 'Baghdad', country: 'IQ', label: 'بغداد', lat: 33.3406, lng: 44.4009 },
  { city: 'Basra', country: 'IQ', label: 'البصرة', lat: 30.5085, lng: 47.7804 },
  { city: 'Erbil', country: 'IQ', label: 'أربيل', lat: 36.1912, lng: 44.0094 },
  { city: 'Sanaa', country: 'YE', label: 'صنعاء', lat: 15.3545, lng: 44.2065 },
  { city: 'Aden', country: 'YE', label: 'عدن', lat: 12.7796, lng: 45.0385 },
  { city: 'Khartoum', country: 'SD', label: 'الخرطوم', lat: 15.5518, lng: 32.5324 },
  { city: 'Nouakchott', country: 'MR', label: 'نواكشوط', lat: 18.0858, lng: -15.9785 },
  { city: 'Mogadishu', country: 'SO', label: 'مقديشو', lat: 2.0371, lng: 45.3438 },
  { city: 'Djibouti', country: 'DJ', label: 'جيبوتي', lat: 11.5890, lng: 43.1450 },
  { city: 'Tripoli', country: 'LY', label: 'طرابلس', lat: 32.8874, lng: 13.1873 },
  { city: 'Tunis', country: 'TN', label: 'تونس', lat: 36.8065, lng: 10.1815 },
  { city: 'Algiers', country: 'DZ', label: 'الجزائر', lat: 36.7323, lng: 3.0875 },
  { city: 'Casablanca', country: 'MA', label: 'الدار البيضاء', lat: 33.5883, lng: -7.6114 },
  { city: 'Rabat', country: 'MA', label: 'الرباط', lat: 34.0132, lng: -6.8326 },
  { city: 'Marrakesh', country: 'MA', label: 'مراكش', lat: 31.6342, lng: -7.9999 },
  { city: 'Istanbul', country: 'TR', label: 'إسطنبول', lat: 41.0138, lng: 28.9497 },
  { city: 'Ankara', country: 'TR', label: 'أنقرة', lat: 39.9199, lng: 32.8543 },
  { city: 'Tehran', country: 'IR', label: 'طهران', lat: 35.6944, lng: 51.4215 },
  { city: 'Karachi', country: 'PK', label: 'كراتشي', lat: 24.8608, lng: 67.0104 },
  { city: 'Lahore', country: 'PK', label: 'لاهور', lat: 31.5580, lng: 74.3507 },
  { city: 'Islamabad', country: 'PK', label: 'إسلام آباد', lat: 33.7215, lng: 73.0433 },
  { city: 'Dhaka', country: 'BD', label: 'دكا', lat: 23.7104, lng: 90.4074 },
  { city: 'Delhi', country: 'IN', label: 'دلهي', lat: 28.6519, lng: 77.2315 },
  { city: 'Kuala Lumpur', country: 'MY', label: 'كوالالمبور', lat: 3.1412, lng: 101.6865 },
  { city: 'Jakarta', country: 'ID', label: 'جاكرتا', lat: -6.2146, lng: 106.8451 },
  { city: 'Lagos', country: 'NG', label: 'لاغوس', lat: 6.4541, lng: 3.3947 },
  { city: 'Dakar', country: 'SN', label: 'داكار', lat: 14.6937, lng: -17.4441 },
  { city: 'Nairobi', country: 'KE', label: 'نيروبي', lat: -1.2833, lng: 36.8167 },
  { city: 'Johannesburg', country: 'ZA', label: 'جوهانسبرغ', lat: -26.2023, lng: 28.0436 },
  { city: 'Moscow', country: 'RU', label: 'موسكو', lat: 55.7520, lng: 37.6178 },
  { city: 'London', country: 'GB', label: 'لندن', lat: 51.5085, lng: -0.1257 },
  { city: 'Paris', country: 'FR', label: 'باريس', lat: 48.8534, lng: 2.3488 },
  { city: 'Berlin', country: 'DE', label: 'برلين', lat: 52.5244, lng: 13.4105 },
  { city: 'Amsterdam', country: 'NL', label: 'أمستردام', lat: 52.3740, lng: 4.8897 },
  { city: 'Brussels', country: 'BE', label: 'بروكسل', lat: 50.8505, lng: 4.3488 },
  { city: 'Stockholm', country: 'SE', label: 'ستوكهولم', lat: 59.3294, lng: 18.0687 },
  { city: 'Rome', country: 'IT', label: 'روما', lat: 41.8919, lng: 12.5113 },
  { city: 'Madrid', country: 'ES', label: 'مدريد', lat: 40.4165, lng: -3.7026 },
  { city: 'New York', country: 'US', label: 'نيويورك', lat: 40.7143, lng: -74.0060 },
  { city: 'Chicago', country: 'US', label: 'شيكاغو', lat: 41.8500, lng: -87.6500 },
  { city: 'Los Angeles', country: 'US', label: 'لوس أنجلوس', lat: 34.0522, lng: -118.2437 },
  { city: 'Houston', country: 'US', label: 'هيوستن', lat: 29.7633, lng: -95.3633 },
  { city: 'Toronto', country: 'CA', label: 'تورنتو', lat: 43.6533, lng: -79.3839 },
  { city: 'Montreal', country: 'CA', label: 'مونتريال', lat: 45.5088, lng: -73.5878 },
  { city: 'Sydney', country: 'AU', label: 'سيدني', lat: -33.8678, lng: 151.2073 },
  { city: 'Melbourne', country: 'AU', label: 'ملبورن', lat: -37.8140, lng: 144.9633 },
]

/**
 * The authority most mosques in a country follow, so picking a place also
 * picks how its times are reckoned; the reader can still change it after.
 */
export function methodFor(country: string): number {
  const by: Record<string, number> = {
    EG: 5, SD: 5, LY: 5, SY: 5, LB: 5, IQ: 3, PS: 5,
    SA: 4, YE: 4,
    AE: 8, KW: 8, QA: 8, BH: 8, OM: 8,
    JO: 23, MA: 21, TN: 18, DZ: 19, TR: 13, MY: 17, ID: 20, FR: 12, RU: 14,
    US: 2, CA: 2, PK: 1, IN: 1, BD: 1,
  }
  return by[country] ?? 3
}

/** The calculation authorities worth offering, by the API's own ids. */
export const PRAYER_METHODS: { id: number; label: string }[] = [
  { id: 5, label: 'الهيئة المصرية العامة للمساحة' },
  { id: 4, label: 'أم القرى، مكة المكرمة' },
  { id: 3, label: 'رابطة العالم الإسلامي' },
  { id: 8, label: 'منطقة الخليج' },
  { id: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية' },
  { id: 13, label: 'ديانة، تركيا' },
  { id: 1, label: 'جامعة العلوم الإسلامية، كراتشي' },
  { id: 23, label: 'وزارة الأوقاف الأردنية' },
  { id: 21, label: 'وزارة الأوقاف المغربية' },
  { id: 18, label: 'تونس' },
  { id: 19, label: 'الجزائر' },
  { id: 17, label: 'ماليزيا' },
  { id: 20, label: 'إندونيسيا' },
  { id: 12, label: 'اتحاد المنظمات الإسلامية في فرنسا' },
  { id: 14, label: 'روسيا' },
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

/** The recordings of one set's adhkar, in order, from the bundled book. */
export function azkarAudio(id: number): string[] {
  const set = BUNDLED_AZKAR.find((c) => Number(c.ID) === Number(id))
  return (set?.items ?? []).map((it) => it.AUDIO).filter((u): u is string => !!u)
}

// ─────────────────────────────────────────────────────────────────────────────
// Morning and evening, told apart
//
// Read from the du'a reference (`@/duas`, itself bundled from `azkar_obj`)
// rather than from Hisn al-Muslim's own combined chapter: that book prints
// the two as one entry with the evening wording bracketed on, which needed
// splitting apart by hand; `azkar_obj` already carries them as two separate,
// complete categories under these same titles, so there is nothing left to
// reconstruct.
// ─────────────────────────────────────────────────────────────────────────────

/** Hisn al-Muslim's own chapter 27 — kept out of the general azkar list, now
 *  that morning and evening are read from `azkar_obj` instead of from it. */
const AZKAR_COMBINED_ID = 27

/**
 * The hundred-fold adhkar, which the wird hands over to the beads.
 *
 * Three entries of the chapter are said a hundred times — "سبحان الله
 * وبحمده", "لا إله إلا الله وحده لا شريك له…" and "أستغفر الله وأتوب إليه" —
 * and all three are already rows of their own on the daily list, counted on
 * the beads, where a hundred of anything belongs. Leaving them in the wird
 * as well asks for three hundred taps on a screen built for reading, and
 * makes a reader who has finished the morning wird look unfinished.
 *
 * So they come out of the morning and evening lists. This is a selection,
 * the same as the morning/evening split above: nothing is rewritten, nothing
 * is dropped from the day, and the words are still said — on the beads, which
 * is where their count is kept.
 */
const HUNDREDFOLD = 100

/** Synthetic ids. Real ones run 1–132, so these collide with nothing. */
export const AZKAR_MORNING_ID = 2701
export const AZKAR_EVENING_ID = 2702
/** Hisn al-Muslim's «الأذكار بعد السلام من الصلاة», said one by one like the morning's. */
export const AZKAR_AFTER_PRAYER_ID = 25

export const AZKAR_MORNING_TITLE = 'أذكار الصباح'
export const AZKAR_EVENING_TITLE = 'أذكار المساء'

function azkarHalf(part: 'morning' | 'evening'): BundledAzkarCategory | null {
  const title = part === 'morning' ? AZKAR_MORNING_TITLE : AZKAR_EVENING_TITLE
  const items: AzkarItem[] = duasIn(title)
    .filter((d) => (d.count ?? 1) < HUNDREDFOLD)
    .map((d, i) => ({
      ID: i,
      ARABIC_TEXT: d.zekr,
      REPEAT: d.count ?? 1,
      FADL: d.description || undefined,
    }))

  if (items.length === 0) return null

  return {
    ID: part === 'morning' ? AZKAR_MORNING_ID : AZKAR_EVENING_ID,
    TITLE: title,
    items,
  }
}

/**
 * How many times each dhikr of a set is said, in order.
 *
 * Read straight out of the bundled text rather than through the async fetch,
 * because the daily list needs the *size* of a set to know when it has been
 * finished and it needs it on the first paint: a row that shows the wird as
 * untouched for half a second and then corrects itself is worse than one that
 * is simply right. Empty for a category the app does not carry, which is the
 * signal to fall back to an ordinary tick.
 */
export function azkarRepeats(id: number): number[] {
  const n = Number(id)
  const set =
    n === AZKAR_MORNING_ID || n === AZKAR_EVENING_ID
      ? azkarHalf(n === AZKAR_MORNING_ID ? 'morning' : 'evening')
      : (BUNDLED_AZKAR.find((c) => Number(c.ID) === n) ?? null)
  return (set?.items ?? []).map((it) => Math.max(1, Number(it.REPEAT) || 1))
}

// ─────────────────────────────────────────────────────────────────────────────
// Endpoint functions
// ─────────────────────────────────────────────────────────────────────────────

/** GET /languages */
export async function getLanguages(): Promise<ApiLanguage[]> {
  const r = await get<{ language?: ApiLanguage[] }>(`${BASE}/languages`)
  return r?.language ?? []
}

/** GET /reciters, and after them the reciters we host ourselves. */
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
  const catalogue = r?.reciters ?? []
  // What changed since a date is a question about the catalogue alone.
  return params.last_updated_date ? catalogue : [...catalogue, ...ownReciters(params)]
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

/**
 * The 114 surahs: their names, which Mushaf page each opens and closes on,
 * and whether each is Meccan or Medinan.
 *
 * Bundled rather than fetched. None of that has changed since the API
 * answered it once, and a reader should be able to open the surah list the
 * moment the app installs, offline included, rather than wait on a network
 * call for a fact that was never going to be different.
 */
const SUWAR = surahsData as ApiSurah[]

export async function getSuwar(): Promise<ApiSurah[]> {
  return SUWAR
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

/** "DD-MM-YYYY", the shape Aladhan keys its days by. */
function aladhanDate(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}-`
    + `${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

function toPrayerDay(d: AladhanDay | undefined): PrayerDay | null {
  if (!d?.timings) return null
  return {
    timings: d.timings,
    hijri: d.date?.hijri?.date ?? '',
    hijriMonth: d.date?.hijri?.month?.ar ?? '',
    gregorian: d.date?.readable ?? '',
    method: d.meta?.method?.name ?? '',
    timezone: d.meta?.timezone ?? '',
  }
}

/**
 * The prayer place as a point, for the qibla: the position itself, or where
 * the city is by our own list. Never the times API's word for it: asked by
 * city, it answers with a stand-in point (8.88, 7.77) whatever the city.
 */
export function prayerPlacePoint(city: string, country: string): { lat: number; lng: number } | null {
  if (city.startsWith('@')) {
    const [lat, lng] = city.slice(1).split(',').map(Number)
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
  }
  return PRAYER_PLACES.find((p) => p.city === city && p.country === country) ?? null
}

// ── Prayer times that survive a day without a connection ─────────────────────
// Each day is its own URL, so the general disk cache has nothing for a new
// day until the app has been online on it — and the times used to fall back
// to nothing at all. Two stores, neither of which expires, close that gap:
// whole months fetched ahead while online, and the last day ever fetched.

const PRAYER_LAST = '@prayer_last/'
const PRAYER_MONTH = '@prayer_month/'

function placeKey(city: string, country: string, method: number) {
  return `${city}|${country}|${method}`.replace(/[^a-zA-Z0-9|]/g, '_')
}

function monthKey(place: string, year: number, month: number) {
  return `${PRAYER_MONTH}${place}/${year}-${month}`
}

/** Months already fetched ahead this session, so it happens once. */
const monthsAhead = new Set<string>()

/** Puts this month and the next on disk, day by day, for the offline days. */
async function keepMonthsAhead(city: string, country: string, method: number) {
  const place = placeKey(city, country, method)
  const now = new Date()
  const months = [
    [now.getFullYear(), now.getMonth() + 1],
    now.getMonth() === 11 ? [now.getFullYear() + 1, 1] : [now.getFullYear(), now.getMonth() + 2],
  ]
  for (const [year, month] of months) {
    const key = monthKey(place, year, month)
    if (monthsAhead.has(key)) continue
    monthsAhead.add(key)
    try {
      const res = await fetch(
        monthUrl(year, month, city, country, method),
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const body = (await res.json()) as { data?: AladhanDay[] }
      const days: Record<string, PrayerDay> = {}
      for (const d of body.data ?? []) {
        const date = (d.date as { gregorian?: { date?: string } } | undefined)?.gregorian?.date
        const day = toPrayerDay(d)
        if (date && day) days[date] = day
      }
      if (Object.keys(days).length) await AsyncStorage.setItem(key, JSON.stringify(days))
    } catch {
      monthsAhead.delete(key) // try again next time
    }
  }
}

/** Today from what is on the device: the stored month, else the last day seen. */
async function storedPrayerDay(city: string, country: string, method: number): Promise<PrayerDay | null> {
  const place = placeKey(city, country, method)
  const now = new Date()
  try {
    const raw = await AsyncStorage.getItem(monthKey(place, now.getFullYear(), now.getMonth() + 1))
    const day = raw ? (JSON.parse(raw) as Record<string, PrayerDay>)[aladhanDate(now)] : null
    if (day) return day
  } catch { /* fall through */ }
  try {
    // A day or two old is still within a minute or two of today's times —
    // far better than a blank screen.
    const raw = await AsyncStorage.getItem(PRAYER_LAST + place)
    return raw ? (JSON.parse(raw) as PrayerDay) : null
  } catch { return null }
}

/** Times as the reader set them (see prayerTune). What is stored is always the untouched time. */
const asSet = (t: PrayerTimings) => tuned(t, usePrayerSettings.getState().tune)

/** A day of prayer times for one city, as the reader set them. */
export async function getPrayerDay(city = 'Cairo', country = 'EG', method = 5): Promise<PrayerDay | null> {
  const day = await getReckonedDay(city, country, method)
  return day && { ...day, timings: asSet(day.timings) }
}

/**
 * A day of prayer times for one city, before any change of the reader's: for
 * the page that makes those changes.
 *
 * Cached for an hour: the times for a given day do not change, and the hour
 * only matters around midnight when the day turns over. Offline, today's
 * times come from the month stored ahead, or the last day fetched — never
 * from nothing.
 */
export async function getReckonedDay(
  city = 'Cairo',
  country = 'EG',
  method = 5,
): Promise<PrayerDay | null> {
  try {
    // The date is in the path so each day is its own cache entry — without
    // it, yesterday's times could be served past midnight.
    const r = await get<{ data?: AladhanDay }>(
      dayUrl(aladhanDate(new Date()), city, country, method),
      60 * 60_000,
    )
    const day = toPrayerDay(r?.data)
    if (day) {
      AsyncStorage.setItem(PRAYER_LAST + placeKey(city, country, method), JSON.stringify(day))
        .catch(() => {})
      void keepMonthsAhead(city, country, method)
      return day
    }
  } catch { /* offline — use what is stored */ }
  return storedPrayerDay(city, country, method)
}

/**
 * A month of prayer times, keyed "DD-MM-YYYY", for booking alarms days ahead.
 * Empty when the request fails; callers fall back to today's times.
 */
export async function getPrayerMonth(
  year: number,
  month: number,
  city = 'Cairo',
  country = 'EG',
  method = 5,
): Promise<Record<string, PrayerTimings>> {
  try {
    const r = await get<{ data?: AladhanDay[] }>(
      monthUrl(year, month, city, country, method),
      6 * 60 * 60_000,
    )
    const out: Record<string, PrayerTimings> = {}
    for (const d of r?.data ?? []) {
      const key = (d.date as { gregorian?: { date?: string } } | undefined)?.gregorian?.date
      if (key && d.timings) out[key] = asSet(d.timings)
    }
    return out
  } catch { return {} }
}

/**
 * A month of days with the hijri date beside each day's times — for the home
 * screen widget, which has to show both with the app closed and no connection.
 * Keyed "DD-MM-YYYY". Shares its cache with getPrayerMonth (same address).
 */
export async function getPrayerMonthDays(
  year: number,
  month: number,
  city = 'Cairo',
  country = 'EG',
  method = 5,
): Promise<Record<string, { timings: PrayerTimings; hijri: string; hijriMonth: string }>> {
  try {
    const r = await get<{ data?: AladhanDay[] }>(
      monthUrl(year, month, city, country, method),
      6 * 60 * 60_000,
    )
    const out: Record<string, { timings: PrayerTimings; hijri: string; hijriMonth: string }> = {}
    for (const d of r?.data ?? []) {
      const key = (d.date as { gregorian?: { date?: string } } | undefined)?.gregorian?.date
      if (key && d.timings) {
        out[key] = { timings: asSet(d.timings), hijri: d.date?.hijri?.date ?? '', hijriMonth: d.date?.hijri?.month?.ar ?? '' }
      }
    }
    return out
  } catch { return {} }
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
  if (BUNDLED_AZKAR.length > 0) {
    const morning = azkarHalf('morning')
    const evening = azkarHalf('evening')
    const rest = BUNDLED_AZKAR
      .filter((c) => Number(c.ID) !== AZKAR_COMBINED_ID)
      .map(({ ID, TITLE }) => ({ ID, TITLE }))

    const halves = [morning, evening]
      .filter((c): c is BundledAzkarCategory => c !== null && c.items.length > 0)
      .map(({ ID, TITLE }) => ({ ID, TITLE }))

    // If the chapter is missing the split yields nothing, and the list is the
    // rest on its own rather than two empty rows.
    return halves.length === 2 ? [...halves, ...rest] : [...rest]
  }

  try {
    const r = await get<unknown>(`${HISN}/husn_ar.json`, 60 * 60_000)
    return unwrapHisn<AzkarCategory>(r).items.filter((c) => c?.TITLE)
  } catch { return [] }
}

export async function getAzkarDetail(id: number): Promise<AzkarDetail | null> {
  if (Number(id) === AZKAR_MORNING_ID || Number(id) === AZKAR_EVENING_ID) {
    const half = azkarHalf(Number(id) === AZKAR_MORNING_ID ? 'morning' : 'evening')
    if (half && half.items.length > 0) {
      return { title: half.TITLE, items: half.items.map(secureAudio) }
    }
    return null
  }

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

/** Build a surah's URL: {server}{padded_surahNum}.{ext} */
export function buildSurahUrl(server: string, surahNum: number, ext = 'mp3'): string {
  const s = server.endsWith('/') ? server : `${server}/`
  return `${s}${String(surahNum).padStart(3, '0')}.${ext}`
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
