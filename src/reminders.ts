import { Platform } from 'react-native'
import { getPrayerTimes, type PrayerTimings } from '@/api'
import { usePrayerSettings } from '@/store/prayer'
import { useReminders, type ReminderKind } from '@/store/reminders'
import { ensureNotificationPermission, loadNotifications } from '@/notifications'
import { REMINDER_SOUNDS, soundFile, soundFor } from '@/sounds'

const CHANNEL_NAME: Record<ReminderKind, string> = {
  salawat: 'الصلاة على النبي ﷺ',
  adhan: 'الأذان',
  qiyam: 'قيام الليل',
  azkar: 'الأذكار',
}

/** The recording this reminder is set to play. */
function chosenSound(kind: ReminderKind): string {
  return soundFor(kind, useReminders.getState().sound[kind]).id
}

/**
 * The Android channel a reminder posts to, named after its sound.
 *
 * Android fixes a channel's sound the moment the channel is first created and
 * will not let the app change it afterwards — that setting belongs to the
 * person, not to us. Giving each recording its own channel is the way around
 * it: choosing a different muezzin posts to a different channel instead of
 * trying to alter one that is already made up.
 */
function channelId(kind: ReminderKind, sound: string): string {
  return kind + '-' + sound + '-' + SOUND_GENERATION
}

/**
 * Bumped whenever the audio behind a name changes.
 *
 * Since Android will not let a channel's sound be altered after it is made,
 * replacing the twenty-five second cut with the whole recording means asking
 * for a new channel rather than a new file — on a phone that already has the
 * old one, the old one is what would go on playing.
 */
const SOUND_GENERATION = 'full'

/** The channels made before the recordings were whole. */
function oldChannelIds(kind: ReminderKind): string[] {
  return REMINDER_SOUNDS[kind].map((sound) => kind + '-' + sound.id)
}

/** Rotated so the same words are not repeated every single time. */
const SALAWAT = [
  'اللّهُمَّ صَلِّ وسَلِّم على نبيّنا محمد',
  'صلّى الله عليه وسلّم — أكثِروا من الصلاة عليه',
  'اللّهُمَّ صَلِّ على محمد وعلى آل محمد',
  'من صلّى عليّ واحدة صلّى الله عليه بها عشرًا',
]

const AZKAR = [
  'لا حول ولا قوّة إلا بالله',
  'الله أكبر',
  'سبحان الله وبحمده، سبحان الله العظيم',
  'لا إله إلا الله وحده لا شريك له',
  'أستغفر الله العظيم وأتوب إليه',
  'الحمد لله ربّ العالمين',
]

const PRAYERS: { key: keyof PrayerTimings; label: string }[] = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
]

/** "19:42" or "19:42 (EET)" -> { hour, minute }, or null. */
function parseTime(value: string | undefined): { hour: number; minute: number } | null {
  if (!value) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  if (hour > 23 || minute > 59) return null
  return { hour, minute }
}

/**
 * Times spread across the waking day.
 *
 * Between eight in the morning and ten at night, evenly, so a reminder set to
 * five a day does not put all five in one afternoon or any of them at four in
 * the morning.
 */
function spreadOverDay(count: number): { hour: number; minute: number }[] {
  const FROM = 8 * 60
  const TO = 22 * 60
  const n = Math.max(1, count)
  if (n === 1) return [{ hour: 12, minute: 0 }]

  const step = (TO - FROM) / (n - 1)
  return Array.from({ length: n }, (_, i) => {
    const at = Math.round(FROM + step * i)
    return { hour: Math.floor(at / 60), minute: at % 60 }
  })
}

/**
 * When the last third of the night begins.
 *
 * Measured from Isha to the next Fajr, which is the night as the prayer times
 * draw it. Without them there is nothing to measure, and the hour the reader
 * chose is used instead.
 */
export function lastThirdOfNight(
  timings: PrayerTimings | null,
  fallbackHour: number
): { hour: number; minute: number } {
  const isha = parseTime(timings?.Isha)
  const fajr = parseTime(timings?.Fajr)
  if (!isha || !fajr) return { hour: fallbackHour, minute: 0 }

  const ishaAt = isha.hour * 60 + isha.minute
  // Fajr belongs to the following day, so it is always past Isha.
  const fajrAt = fajr.hour * 60 + fajr.minute + 24 * 60
  const start = ishaAt + ((fajrAt - ishaAt) * 2) / 3
  const at = Math.round(start) % (24 * 60)

  return { hour: Math.floor(at / 60), minute: at % 60 }
}

async function ensureChannel(kind: ReminderKind): Promise<string | undefined> {
  const sound = chosenSound(kind)
  if (Platform.OS !== 'android') return undefined
  const Notifications = loadNotifications()
  if (!Notifications) return undefined

  const id = channelId(kind, sound)
  await Notifications.setNotificationChannelAsync(id, {
    name: CHANNEL_NAME[kind],
    // The adhan and the call to stand at night are the point of the app, not
    // a background murmur, so they are allowed to interrupt.
    importance:
      kind === 'adhan' || kind === 'qiyam'
        ? Notifications.AndroidImportance.HIGH
        : Notifications.AndroidImportance.DEFAULT,
    sound: soundFile(sound),
    vibrationPattern: [0, 150],
  })

  // The channels for the recordings no longer chosen are taken down, so the
  // app's notification settings do not fill up with one row per muezzin the
  // reader tried and moved on from. The ones from before the recordings were
  // whole go with them, since nothing will ever post to those again.
  const stale = [
    ...REMINDER_SOUNDS[kind]
      .filter((other) => other.id !== sound)
      .map((other) => channelId(kind, other.id)),
    ...oldChannelIds(kind),
  ]
  for (const old of stale) {
    try {
      await Notifications.deleteNotificationChannelAsync(old)
    } catch {
      // Never created, which is the common case.
    }
  }

  return id
}

/**
 * Books every reminder the reader has asked for, from scratch.
 *
 * Everything is cancelled first rather than added to. The alternative is
 * working out what is already booked and reconciling it, which goes wrong the
 * moment a setting changes while the app is closed — and scheduling the same
 * reminder twice is the one failure a reader would actually notice.
 */
export async function syncReminders(): Promise<boolean> {
  const Notifications = loadNotifications()
  if (!Notifications) return false

  const state = useReminders.getState()
  const anyOn =
    state.salawat.enabled || state.adhan.enabled ||
    state.qiyam.enabled || state.azkar.enabled

  // Clearing ours and booking nothing is the whole job when all are off.
  await cancelAll()
  if (!anyOn) return true

  const allowed = await ensureNotificationPermission()
  if (!allowed) return false

  const daily = async (
    kind: ReminderKind,
    index: number,
    hour: number,
    minute: number,
    title: string,
    body: string,
  ) => {
    const sound = chosenSound(kind)
    await Notifications.scheduleNotificationAsync({
      identifier: `${kind}-${index}`,
      content: {
        title,
        body,
        // Named on the notification for iOS, which takes it from here, and
        // set on the channel for Android, which takes it from there.
        sound: soundFile(sound),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? channelId(kind, sound) : undefined,
      },
    })
  }

  try {
    if (state.salawat.enabled) {
      await ensureChannel('salawat')
      const times = spreadOverDay(state.salawat.perDay)
      for (let i = 0; i < times.length; i++) {
        await daily(
          'salawat', i, times[i].hour, times[i].minute,
          'الصلاة على النبي ﷺ',
          SALAWAT[i % SALAWAT.length],
        )
      }
    }

    if (state.azkar.enabled) {
      await ensureChannel('azkar')
      const times = spreadOverDay(state.azkar.perDay)
      for (let i = 0; i < times.length; i++) {
        await daily(
          'azkar', i, times[i].hour, times[i].minute,
          'ذِكر',
          AZKAR[i % AZKAR.length],
        )
      }
    }

    // The prayer times move a little each day, so these are rebuilt from
    // today's whenever the app is opened.
    const needTimings = state.adhan.enabled || state.qiyam.enabled
    // The same city and authority the prayer times screen shows, so the
    // adhan does not go off at a time the app is not displaying.
    const place = usePrayerSettings.getState()
    const timings = needTimings
      ? await getPrayerTimes(place.city, place.country, place.method)
      : null

    if (state.adhan.enabled && timings) {
      await ensureChannel('adhan')
      for (let i = 0; i < PRAYERS.length; i++) {
        const at = parseTime(timings[PRAYERS[i].key])
        if (!at) continue
        await daily(
          'adhan', i, at.hour, at.minute,
          `حان الآن موعد صلاة ${PRAYERS[i].label}`,
          'حيّ على الصلاة، حيّ على الفلاح',
        )
      }
    }

    if (state.qiyam.enabled) {
      await ensureChannel('qiyam')
      // The API gives the last third outright; working it out from Isha
      // and Fajr is only the fallback for when it does not.
      const published = parseTime(timings?.Lastthird)
      const at = published ?? lastThirdOfNight(timings, state.qiyamHour)
      await daily(
        'qiyam', 0, at.hour, at.minute,
        'قيام الليل',
        'ينزل ربّنا إلى السماء الدنيا في الثلث الأخير من الليل',
      )
    }

    return true
  } catch {
    return false
  }
}

/**
 * Sounds one reminder now, so a choice can be heard before it is kept.
 *
 * It goes out as a real notification on the real channel rather than playing
 * the file directly, which is the only way to hear what will actually happen:
 * the volume, the vibration and whether the phone is on silent are the
 * system's business, and a sound played in-app answers none of it.
 */
export async function previewReminder(kind: ReminderKind): Promise<boolean> {
  const Notifications = loadNotifications()
  if (!Notifications) return false

  const allowed = await ensureNotificationPermission()
  if (!allowed) return false

  try {
    const channel = await ensureChannel(kind)
    const sound = chosenSound(kind)
    await Notifications.scheduleNotificationAsync({
      // A fixed id, so trying four muezzins in a row leaves one notification
      // behind rather than four.
      identifier: `${kind}-preview`,
      content: {
        title: CHANNEL_NAME[kind],
        body: soundFor(kind, sound).label,
        sound: soundFile(sound),
      },
      // A channel on its own, or nothing at all, both mean deliver now.
      trigger: channel ? { channelId: channel } : null,
    })
    return true
  } catch {
    return false
  }
}

/** Takes back everything this module booked, and nothing else. */
export async function cancelAll(): Promise<void> {
  const Notifications = loadNotifications()
  if (!Notifications) return

  const kinds: ReminderKind[] = ['salawat', 'adhan', 'qiyam', 'azkar']
  for (const kind of kinds) {
    // More than any of them schedules, so none is left behind after the
    // count is lowered.
    for (let i = 0; i < 24; i++) {
      try {
        await Notifications.cancelScheduledNotificationAsync(`${kind}-${i}`)
      } catch {
        // Nothing booked under that id.
      }
    }
  }
}
