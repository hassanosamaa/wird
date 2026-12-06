import { Platform } from 'react-native'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AZKAR_EVENING_ID, AZKAR_MORNING_ID, getPrayerMonthDays, type PrayerTimings } from '@/api'
import { loadNotifications } from '@/notifications'
import { usePrayerSettings } from '@/store/prayer'
import type { IconName } from '@/components/Icons'

/**
 * «أوقات الذكر»: the adhkar and duas that have an hour of their own — the
 * morning and evening adhkar, the adhkar after each prayer, al-Mulk before sleep, the dua before Maghrib,
 * al-Kahf on Friday and the dua before breaking the fast in Ramadan.
 *
 * Each comes as a notification that stays in the shade until it is opened
 * or its time has passed, and a tap on it opens the place it is said from.
 */

type PrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'

/** Hisn al-Muslim's chapter «الأذكار بعد السلام من الصلاة». */
const AFTER_PRAYER_ID = 25

export interface TimedItem {
  id: string
  title: string
  body: (friday: boolean) => string
  icon: IconName
  /** From a prayer, minutes after it (before it when negative); or a minute of the day. */
  anchor: { prayer: PrayerKey } | { fixed: true }
  /** The default: the offset in minutes, or the minute of the day. */
  at: number
  /** How long the notification stays before it is cleared as past, in minutes. */
  lasts: number
  /** Weekdays only, Sunday 0. */
  days?: number[]
  ramadan?: boolean
  route: string
  /** What the hour is called on the page. */
  when: string
  /**
   * Items that are one on the page: shown as a single row under the first
   * one's title, its switch and its time setting moving them all.
   */
  group?: { id: string; when: string }
}

export const TIMED: TimedItem[] = [
  {
    id: 'morning', title: 'أذكار الصباح', icon: 'adhkarMorning',
    body: () => 'حان وقت أذكار الصباح — اضغط وابدأ',
    anchor: { prayer: 'Fajr' }, at: 30, lasts: 300,
    route: `/azkar/${AZKAR_MORNING_ID}?title=${encodeURIComponent('أذكار الصباح')}`, when: 'بعد الفجر',
  },
  {
    id: 'evening', title: 'أذكار المساء', icon: 'adhkarEvening',
    body: () => 'حان وقت أذكار المساء — اضغط وابدأ',
    anchor: { prayer: 'Asr' }, at: 30, lasts: 240,
    route: `/azkar/${AZKAR_EVENING_ID}?title=${encodeURIComponent('أذكار المساء')}`, when: 'بعد العصر',
  },
  {
    id: 'dua-maghrib', title: 'دعاء قبل المغرب', icon: 'beads',
    body: (friday) => (friday ? 'آخر ساعة من يوم الجمعة، ساعة الإجابة — ادعُ' : 'قبل المغرب وقت دعاء — ادعُ ربك'),
    anchor: { prayer: 'Maghrib' }, at: -30, lasts: 30,
    route: '/sunnah-duas', when: 'قبل المغرب',
  },
  {
    id: 'mulk', title: 'سورة الملك قبل النوم', icon: 'moon',
    body: () => 'المانعة من عذاب القبر — اقرأها قبل ما تنام',
    anchor: { fixed: true }, at: 22 * 60 + 30, lasts: 240,
    route: '/quran/67', when: 'قبل النوم',
  },
  {
    id: 'kahf', title: 'سورة الكهف', icon: 'mushaf',
    body: () => 'يوم الجمعة — نورٌ لك ما بين الجمعتين',
    anchor: { fixed: true }, at: 9 * 60, lasts: 540, days: [5],
    route: '/quran/18', when: 'يوم الجمعة',
  },
  {
    id: 'iftar', title: 'دعاء قبل الإفطار', icon: 'fast',
    body: () => 'للصائم عند فطره دعوةٌ لا تُرد — ادعُ قبل أذان المغرب',
    anchor: { prayer: 'Maghrib' }, at: -10, lasts: 40, ramadan: true,
    route: '/sunnah-duas', when: 'قبل المغرب في رمضان',
  },
  // The adhkar after the salam, a quarter of an hour after each of the five.
  ...([
    ['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء'],
  ] as [PrayerKey, string][]).map(([prayer, name]): TimedItem => ({
    id: `after-${prayer}`, title: 'أذكار بعد الصلاة', icon: 'beads',
    body: () => 'أذكار ما بعد السلام من الصلاة — اضغط وابدأ',
    anchor: { prayer }, at: 15, lasts: 45,
    route: `/azkar/${AFTER_PRAYER_ID}?title=${encodeURIComponent('أذكار بعد الصلاة')}`, when: `بعد ${name}`,
    group: { id: 'after-prayer', when: 'بعد كل صلاة من الخمس' },
  })),
]

interface TimedState {
  on: Record<string, boolean>
  at: Record<string, number>
  setOn: (id: string, on: boolean) => void
  setAt: (id: string, at: number) => void
}

export const useTimed = create<TimedState>()(
  persist(
    (set) => ({
      on: {},
      at: {},
      setOn: (id, on) => set((s) => ({ on: { ...s.on, [id]: on } })),
      setAt: (id, at) => set((s) => ({ at: { ...s.at, [id]: at } })),
    }),
    { name: 'wird-timed', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/** On unless the reader turned it off. */
export const isOn = (id: string) => useTimed.getState().on[id] ?? true
export const atOf = (item: TimedItem) => useTimed.getState().at[item.id] ?? item.at

function parse(v: string | undefined): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(v ?? '')
  return m ? +m[1] * 60 + +m[2] : null
}

/** The minute of the day an item comes at, on a day with these times. */
export function minuteOf(item: TimedItem, timings: PrayerTimings | null, at = atOf(item)): number | null {
  if ('fixed' in item.anchor) return at
  const base = parse(timings?.[item.anchor.prayer])
  return base == null ? null : base + at
}

/** Aladhan names the month with its harakat, «رَمَضان»: compared without them. */
export const isRamadan = (month?: string) => /رمضان/.test((month ?? '').replace(/[ً-ٰٟ]/g, ''))

const CHANNEL = 'timed-adhkar'
const DAYS = 7
const key = (d: Date) => `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`

export const anyTimedOn = () => TIMED.some((t) => isOn(t.id))

export async function cancelTimed(): Promise<void> {
  const N = loadNotifications()
  if (!N) return
  for (const t of TIMED) {
    for (let d = 0; d < DAYS; d++) {
      try { await N.cancelScheduledNotificationAsync(`timed-${t.id}-${d}`) } catch { /* none */ }
    }
  }
}

/** Books a week of them. Called with the other reminders, after they were all cleared. */
export async function bookTimed(): Promise<void> {
  const N = loadNotifications()
  if (!N || !anyTimedOn()) return
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: 'أوقات الأذكار والأدعية',
      importance: N.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
    })
  }
  const place = usePrayerSettings.getState()
  const days: Record<string, { timings: PrayerTimings; hijriMonth: string }> = {}
  const months = new Set<string>()
  for (let d = 0; d < DAYS; d++) {
    const x = new Date(); x.setDate(x.getDate() + d)
    months.add(`${x.getFullYear()}-${x.getMonth() + 1}`)
  }
  for (const m of months) {
    const [y, mo] = m.split('-').map(Number)
    Object.assign(days, await getPrayerMonthDays(y, mo, place.city, place.country, place.method).catch(() => ({})))
  }

  const now = Date.now()
  for (let d = 0; d < DAYS; d++) {
    const day = new Date(); day.setDate(day.getDate() + d); day.setHours(0, 0, 0, 0)
    const info = days[key(day)]
    const friday = day.getDay() === 5
    for (const t of TIMED) {
      if (!isOn(t.id)) continue
      if (t.days && !t.days.includes(day.getDay())) continue
      if (t.ramadan && !isRamadan(info?.hijriMonth)) continue
      const minute = minuteOf(t, info?.timings ?? null)
      if (minute == null) continue
      const at = day.getTime() + minute * 60_000
      if (at <= now) continue
      await N.scheduleNotificationAsync({
        identifier: `timed-${t.id}-${d}`,
        content: {
          title: t.title,
          body: t.body(friday),
          sound: true,
          // Stays in the shade until it is opened or its time is over.
          sticky: true,
          autoDismiss: false,
          data: { route: t.route, until: at + t.lasts * 60_000, timed: t.id },
        },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: Platform.OS === 'android' ? CHANNEL : undefined },
      })
    }
  }
}

/** Takes down the ones whose time has passed. Run when the app comes to the front. */
export async function clearPastTimed(): Promise<void> {
  const N = loadNotifications()
  if (!N) return
  try {
    const shown = await N.getPresentedNotificationsAsync()
    const now = Date.now()
    for (const n of shown) {
      const until = (n.request.content.data as { until?: number } | null)?.until
      if (typeof until === 'number' && until < now) await N.dismissNotificationAsync(n.request.identifier)
    }
  } catch { /* nothing shown */ }
}

/**
 * Opens the place a tapped notification points to, and takes it down: it
 * was there to bring the reader here.
 */
export function listenForTaps(go: (route: string) => void): () => void {
  const N = loadNotifications()
  if (!N) return () => {}
  const handle = (r: { notification: { request: { identifier: string; content: { data?: unknown } } } }) => {
    const data = r.notification.request.content.data as { route?: string; timed?: string } | undefined
    if (!data?.route || !data.timed) return
    N.dismissNotificationAsync(r.notification.request.identifier).catch(() => {})
    go(data.route)
  }
  N.getLastNotificationResponseAsync?.().then((r) => { if (r) handle(r) }).catch(() => {})
  const sub = N.addNotificationResponseReceivedListener(handle)
  return () => sub.remove()
}
