import { Appearance } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { PrayerTimings } from '@/api'
import { sceneAt, type PrayerScene } from '@/prayers'

/**
 * What the home screen widget reads, written by the app and read again by
 * the widget with the app closed and no connection.
 *
 * The widget runs its own small JS task, without the app's stores in
 * memory, so everything it needs is on disk: a few weeks of prayer days
 * (with the hijri date), and the last recitation heard and the last page
 * read, straight from the app's own saved stores.
 */
export const WIDGET_DAYS_KEY = 'wird-widget-days'
const LAST_LISTEN_KEY = 'islamic-last-listen'
const LAST_READING_KEY = 'islamic-last-reading'
const LAST_QURAN_KEY = 'islamic-quran'
/** The app's chosen look (ThemeProvider): light, dark, sepia or system. */
const THEME_MODE_KEY = 'islamic-theme-mode'

export interface WidgetDay {
  timings: Pick<PrayerTimings, 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'> & { Sunrise?: string }
  hijri: string
  hijriMonth: string
}

export interface WidgetSnapshot {
  city: string
  days: Record<string, WidgetDay>
}

const PRAYERS: { key: keyof WidgetDay['timings']; label: string }[] = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
]

export function toArabicNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export function dayKey(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

/** "15:12 (EET)" → minutes past midnight. */
function minutesOf(s?: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(s ?? '')
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** "٣:١٢ م". */
function clock12(mins: number): string {
  const h = Math.floor(mins / 60) % 24
  const m = mins % 60
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${toArabicNum(h12)}:${toArabicNum(String(m).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`
}

/** "بعد ساعة و٢٠ دقيقة". */
function inText(mins: number): string {
  if (mins <= 0) return 'دلوقتي'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  const hours = h === 0 ? '' : h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${toArabicNum(h)} ساعات`
  const minutes = m === 0 ? '' : m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : `${toArabicNum(m)} دقيقة`
  return 'بعد ' + [hours, minutes].filter(Boolean).join(' و')
}

/** "٢١ جمادى الأولى ١٤٤٨". */
function hijriText(day?: WidgetDay): string {
  if (!day?.hijri) return ''
  const p = day.hijri.split('-')
  if (p.length < 3) return ''
  return `${toArabicNum(Number(p[0]))} ${day.hijriMonth} ${toArabicNum(p[2])}`
}

export interface WidgetPrayer {
  label: string
  /** «٣:١٢», the half of the day left out: the order says it. */
  time: string
  next: boolean
}

export interface WidgetView {
  ready: boolean
  /** The five of the day; after Isha, tomorrow's. */
  prayers: WidgetPrayer[]
  prayer: string
  time: string
  remaining: string
  /** The hour of the day, for the same picture the home page shows. */
  scene: PrayerScene
  hijri: string
  city: string
  /** Whichever was touched last — the mushaf, a recitation or a book — opened straight from the widget. */
  resume: WidgetResume | null
  /** The app is set to a light look: the widget is a white card instead of the night picture. */
  light: boolean
}

export interface WidgetResume {
  icon: string
  title: string
  sub: string
  uri: string
}

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** Light and sepia are light; «system» follows the phone; the app's default is dark. */
async function isLight(): Promise<boolean> {
  let mode: string | null = null
  try { mode = await AsyncStorage.getItem(THEME_MODE_KEY) } catch { /* the default */ }
  if (mode === 'light' || mode === 'sepia') return true
  if (mode === 'system') return Appearance.getColorScheme() === 'light'
  return false
}

/** Everything the widget shows, worked out at this moment from what is on disk. */
export async function widgetView(now = new Date()): Promise<WidgetView> {
  const snap = await readJSON<WidgetSnapshot>(WIDGET_DAYS_KEY)
  const today = snap?.days[dayKey(now)]
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const tomorrow = snap?.days[dayKey(tomorrowDate)] ?? today
  const nowMin = now.getHours() * 60 + now.getMinutes()

  let prayer = ''
  let at: number | null = null
  let left = 0
  let shown = today
  if (today) {
    for (const p of PRAYERS) {
      const m = minutesOf(today.timings[p.key])
      if (m != null && m > nowMin) { prayer = p.label; at = m; left = m - nowMin; break }
    }
    // After Isha: tomorrow's Fajr.
    if (at == null && tomorrow) {
      const m = minutesOf(tomorrow.timings.Fajr)
      if (m != null) { prayer = 'الفجر'; at = m; left = m + 24 * 60 - nowMin; shown = tomorrow }
    }
  }

  const prayers: WidgetPrayer[] = PRAYERS.map((p) => {
    const m = minutesOf(shown?.timings[p.key])
    return { label: p.label, time: m != null ? clock12(m).split(' ')[0] : '—', next: p.label === prayer }
  })

  // The newest of the three: the mushaf, a recitation, a book's page.
  type Quran = { state?: { lastRead?: { surahId?: number; ayahNum?: number; surahName?: string; savedAt?: number } | null } }
  type Listen = { state?: { entry?: { item?: { title?: string; sheikh?: string }; savedAt?: number } | null } }
  type Reading = { state?: { entry?: { kicker?: string; title?: string; route?: string; at?: number } | null } }
  const lastQuran = (await readJSON<Quran>(LAST_QURAN_KEY))?.state?.lastRead
  const lastListen = (await readJSON<Listen>(LAST_LISTEN_KEY))?.state?.entry
  const lastReading = (await readJSON<Reading>(LAST_READING_KEY))?.state?.entry
  const candidates: { at: number; resume: WidgetResume }[] = []
  if (lastQuran?.surahId && lastQuran.ayahNum) {
    candidates.push({
      at: lastQuran.savedAt ?? 0,
      resume: {
        icon: '📖',
        title: !lastQuran.surahName ? 'المصحف' : lastQuran.surahName.startsWith('سورة') ? lastQuran.surahName : `سورة ${lastQuran.surahName}`,
        sub: `كمّل المصحف · الآية ${toArabicNum(lastQuran.ayahNum)}`,
        uri: `islamicaudio://quran/${lastQuran.surahId}?ayah=${lastQuran.ayahNum}`,
      },
    })
  }
  if (lastListen?.item?.title) {
    candidates.push({
      at: lastListen.savedAt ?? 0,
      resume: {
        icon: '🎧',
        title: lastListen.item.title,
        sub: lastListen.item.sheikh ? `كمّل السماع · ${lastListen.item.sheikh}` : 'كمّل السماع',
        // The home page picks this up and plays on from where it stopped.
        uri: 'islamicaudio://?resume=listen',
      },
    })
  }
  if (lastReading?.title && lastReading.route) {
    candidates.push({
      at: lastReading.at ?? 0,
      resume: {
        icon: '📚',
        title: lastReading.title,
        sub: lastReading.kicker ? `كمّل القراءة · ${lastReading.kicker}` : 'كمّل القراءة',
        uri: 'islamicaudio:/' + lastReading.route,
      },
    })
  }
  candidates.sort((a, b) => b.at - a.at)
  const resume = candidates[0]?.resume ?? null

  return {
    ready: at != null,
    prayers,
    prayer,
    time: at != null ? clock12(at % (24 * 60)) : '',
    remaining: at != null ? inText(left) : '',
    // The date goes with the times shown: after Isha, tomorrow's.
    hijri: hijriText(shown),
    // Saved days from before Sunrise was kept fall back to the clock's guess.
    scene: sceneAt(today?.timings.Sunrise ? (today.timings as unknown as PrayerTimings) : undefined, now),
    city: snap?.city ?? '',
    resume,
    light: await isLight(),
  }
}
