import { Platform } from 'react-native'
import { getPrayerMonthDays } from '@/api'
import { ensureNotificationPermission, loadNotifications } from '@/notifications'
import { minutesOfClock } from '@/prayers'
import { usePrayerSettings } from '@/store/prayer'
import { useSunan } from '@/store/sunan'
import { parseHijri, remindMinute, type DayTimes } from '@/sunnahDay'
import { clockText, type Sunnah } from '@/sunan'
import { showAlert } from '@/components/AppAlert'

/** «ذكّرني بعدين», and the word on the eve of Arafah and Ashura. */

const CHANNEL = 'sunnah'
type Notifications = NonNullable<ReturnType<typeof loadNotifications>>

async function book(N: Notifications, id: string, at: number, title: string, body: string, route: string) {
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, { name: 'أحيِ سنة', importance: N.AndroidImportance.HIGH })
  }
  await N.scheduleNotificationAsync({
    identifier: id,
    // `timed` lets the root's listener open the route on a tap (see timed.ts).
    content: { title, body, sound: true, data: { route, timed: 'sunnah' } },
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: Platform.OS === 'android' ? CHANNEL : undefined },
  })
}

async function remindAt(s: Sunnah, at: number) {
  const N = loadNotifications()
  if (!N || !(await ensureNotificationPermission())) {
    showAlert('الإشعارات مقفولة', 'اسمح للتطبيق بالإشعارات من إعدادات الموبايل عشان نقدر نفكّرك.')
    return
  }
  try {
    // One id: asking again moves the reminder rather than adding a second.
    await book(N, 'sunnah-later', at, `سنة اليوم: ${s.name}`, s.meta.how, `/sunan/${s.n}`)
    useSunan.getState().setRemind({ id: s.n, at })
  } catch {
    showAlert('ما قدرناش نضبط التذكير', 'جرّب تاني بعد شوية.')
  }
}

export async function cancelRemind() {
  useSunan.getState().setRemind(null)
  await loadNotifications()?.cancelScheduledNotificationAsync('sunnah-later').catch(() => {})
}

/** Marks it done today, or takes that back; done, its reminder is called off. */
export function applySunnah(id: number) {
  const { toggle, remind } = useSunan.getState()
  toggle(id)
  const { today } = useSunan.getState()
  if (remind?.id === id && today.ids.includes(id)) void cancelRemind()
}

/** Asks when: in its own hour where that is still to come, or in an hour. */
export function askRemind(s: Sunnah, times: DayTimes, eve = false) {
  const now = new Date()
  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0)
  const minute = now.getHours() * 60 + now.getMinutes()
  const own = remindMinute(s.meta.slot ?? 'any', times, minute, eve)
  // setMinutes, not a sum of milliseconds: right on the days the clock changes.
  const ownAt = own == null ? null : new Date(midnight).setMinutes(own)
  showAlert('نفكّرك إمتى؟', s.name, [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'بعد ساعة', onPress: () => void remindAt(s, Date.now() + 3_600_000) },
    ownAt != null
      ? { text: `${eve || s.meta.slot === 'suhoor' ? 'السحر' : 'في وقتها'} ${clockText(own!)}`, onPress: () => void remindAt(s, ownAt) }
      : { text: 'بعد ٣ ساعات', onPress: () => void remindAt(s, Date.now() + 3 * 3_600_000) },
  ])
}

const EVES = [
  { id: 'sunnah-eve-arafah', month: 12, day: 8, n: 42, title: 'بكرة يوم عرفة', body: 'انوِ الصيام من النهارده، وما تنساش السحور.' },
  { id: 'sunnah-eve-ashura', month: 1, day: 9, n: 43, title: 'بكرة يوم عاشوراء', body: 'انوِ الصيام من النهارده، وما تنساش السحور.' },
]

/**
 * Books the two eves falling in this month or the next, after Asr. Only
 * where notifications are already allowed: it never asks on its own.
 */
export async function bookSunnahEves(): Promise<void> {
  const N = loadNotifications()
  if (!N) return
  try {
    if (!useSunan.persist.hasHydrated()) {
      await new Promise<void>((done) => {
        const off = useSunan.persist.onFinishHydration(() => { off(); done() })
        if (useSunan.persist.hasHydrated()) { off(); done() }
      })
    }
    if (!useSunan.getState().eves) {
      for (const e of EVES) await N.cancelScheduledNotificationAsync(e.id).catch(() => {})
      return
    }
    if (!(await N.getPermissionsAsync()).granted) return
    const place = usePrayerSettings.getState()
    const now = new Date()
    for (const ahead of [0, 1]) {
      const m = new Date(now.getFullYear(), now.getMonth() + ahead, 1)
      const days = await getPrayerMonthDays(m.getFullYear(), m.getMonth() + 1, place.city, place.country, place.method)
      for (const [key, info] of Object.entries(days)) {
        const h = parseHijri(info.hijri)
        const eve = h && EVES.find((e) => e.month === h.month && e.day === h.day)
        if (!eve) continue
        const [d, mo, y] = key.split('-').map(Number)
        const at = new Date(y, mo - 1, d).setMinutes((minutesOfClock(info.timings.Asr) ?? 915) + 30)
        if (at > Date.now()) await book(N, eve.id, at, eve.title, eve.body, `/sunan/${eve.n}`)
      }
    }
  } catch { /* booked again the next time the app opens */ }
}
