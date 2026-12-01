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

export interface WidgetView {
  ready: boolean
  prayer: string
  time: string
  remaining: string
  /** The hour of the day, for the same picture the home page shows. */
  scene: PrayerScene
  hijri: string
  city: string
  /** The last thing heard or read, whichever is newer. */
  resume: { icon: 'listen' | 'read'; title: string; sub: string; uri: string } | null
}

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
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
  if (today) {
    for (const p of PRAYERS) {
      const m = minutesOf(today.timings[p.key])
      if (m != null && m > nowMin) { prayer = p.label; at = m; left = m - nowMin; break }
    }
    // After Isha: tomorrow's Fajr.
    if (at == null && tomorrow) {
      const m = minutesOf(tomorrow.timings.Fajr)
      if (m != null) { prayer = 'الفجر'; at = m; left = m + 24 * 60 - nowMin }
    }
  }

  // The newer of the last recitation and the last page.
  type Listen = { state?: { entry?: { item?: { title?: string; sheikh?: string }; savedAt?: number } | null } }
  type Reading = { state?: { entry?: { kicker?: string; title?: string; route?: string; at?: number } | null } }
  const listen = (await readJSON<Listen>(LAST_LISTEN_KEY))?.state?.entry
  const reading = (await readJSON<Reading>(LAST_READING_KEY))?.state?.entry
  let resume: WidgetView['resume'] = null
  const listenAt = listen?.item?.title ? listen.savedAt ?? 0 : -1
  const readAt = reading?.title && reading.route ? reading.at ?? 0 : -1
  if (listenAt >= 0 && listenAt >= readAt) {
    resume = {
      icon: 'listen',
      title: listen!.item!.title!,
      sub: listen!.item!.sheikh ? `آخر سماع · ${listen!.item!.sheikh}` : 'آخر سماع',
      // The home page picks this up and carries on where it stopped.
      uri: 'islamicaudio://?resume=listen',
    }
  } else if (readAt >= 0) {
    resume = {
      icon: 'read',
      title: reading!.title!,
      sub: `كمّل القراءة · ${reading!.kicker ?? ''}`,
      uri: 'islamicaudio:/' + reading!.route!,
    }
  }

  return {
    ready: at != null,
    prayer,
    time: at != null ? clock12(at % (24 * 60)) : '',
    remaining: at != null ? inText(left) : '',
    hijri: hijriText(today),
    // Saved days from before Sunrise was kept fall back to the clock's guess.
    scene: sceneAt(today?.timings.Sunrise ? (today.timings as unknown as PrayerTimings) : undefined, now),
    city: snap?.city ?? '',
    resume,
  }
}
