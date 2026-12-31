import { Platform } from 'react-native'
import { getPrayerMonth, getPrayerTimes, SURAH_NAMES, type PrayerTimings } from '@/api'
import { useMorningRecitation } from '@/store/morningRecitation'
import { savedRecitation } from '@/services/morningRecitation'
import { RECITAL_STORES, useFajrTawashih, useMaghribIbtihalat, type RecitalKind } from '@/store/fajrTawashih'
import { RECITALS, recitalSeconds, refreshRecital, savedRecital } from '@/services/fajrTawashih'
import { AdhanAlarm } from '../modules/adhan-alarm'
import { usePrayerSettings } from '@/store/prayer'
import { useReminders, volumeOf, type AdhanKey, type ReminderKind, type VolumeKey } from '@/store/reminders'
import { ensureNotificationPermission, loadNotifications } from '@/notifications'
import { ADHAN_KEYS, adhanFor, DUA_AFTER_ADHAN, REMINDER_SOUNDS, REMOTE_ADHANS, soundFile, soundFor } from '@/sounds'
import { adhanUrl, downloadAdhan, myAdhan, remoteAdhan, savedAdhan } from '@/services/adhanFiles'
import { THEMED_AYAHS, AYAH_TOPICS, type AyahTopic, type ThemedAyah } from '@/data/themedAyahs'
import { ensureAyah, savedAyah } from '@/services/ayahAudio'
import { canStoreFiles } from '@/services/storage'
import { allowDownload, downloadAllowed, offerDownload } from '@/downloadConsent'
import { useAyahAudio } from '@/store/ayahAudio'
import { PRAYERS } from '@/prayers'
import { anyTimedOn, bookTimed, cancelTimed } from '@/timed'

/** expo-notifications itself, once it has been found. */
type NotificationsApi = NonNullable<ReturnType<typeof loadNotifications>>

/** The warning before the adhan, which is not one of the four reminders. */
const PREPARE_CHANNEL = 'adhan-prepare'

/** The repeating qiyam rings an earlier version booked, swept by `cancelAll`. */
const LEGACY_QIYAM_RINGS = 15
const LEGACY_QIYAM_NIGHTS = 7

/** «آيات في يومك», which is not one of them either. */
const AYAH_CHANNEL = 'ayah-of-day'

const CHANNEL_NAME: Record<ReminderKind, string> = {
  salawat: 'الصلاة على النبي ﷺ',
  adhan: 'الأذان',
  qiyam: 'قيام الليل',
  azkar: 'الأذكار',
}

function toArabicNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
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
 * Since Android will not let a channel's sound be altered after it is made —
 * nor which of the phone's volumes it is played at — a change like moving the
 * adhan onto the alarm stream means asking for a new channel rather than a new
 * setting. On a phone that already has the old one, the old one is what would
 * go on playing, at the old volume.
 */
const SOUND_GENERATION = 'alarm5'

/** Every generation before this one, oldest first. '' is before they existed. */
const PAST_GENERATIONS = ['', 'full', 'alarm', 'alarm2', 'alarm3', 'ring1', 'alarm4']

/** The channels left behind by earlier versions of the app. */
function oldChannelIds(kind: ReminderKind): string[] {
  return REMINDER_SOUNDS[kind].flatMap((sound) =>
    PAST_GENERATIONS.map(
      (gen) => kind + '-' + sound.id + (gen ? '-' + gen : '')
    )
  )
}

/**
 * The adhkar, one after another through the day, each in its own voice.
 * `sound` is the recording's resource name (src/sounds.ts, app.json).
 */
const DHIKR_ROTATION: { sound: string; text: string }[] = [
  { sound: 'azkar', text: 'أستغفر الله العظيم وأتوب إليه' },
  { sound: 'salawat', text: 'اللّهُمَّ صَلِّ وسَلِّم على نبيّنا محمد' },
  { sound: 'dhikr_hawqala', text: 'لا حول ولا قوّة إلا بالله' },
  { sound: 'dhikr_tahlil', text: 'لا إله إلا الله' },
  { sound: 'dhikr_azim', text: 'سبحان ربّي العظيم' },
  { sound: 'dhikr_baqiyat', text: 'سبحان الله، والحمد لله، والله أكبر' },
  { sound: 'dhikr_shahada', text: 'أشهد أن لا إله إلا الله وحده لا شريك له' },
]

/**
 * The adhkar this build can voice: all of them from versionCode 18, which
 * carries their recordings; before it only the two every build has, so the
 * words never come with another dhikr's voice.
 */
function dhikrRotation(): { sound: string; text: string }[] {
  return dhikrVoices() ? DHIKR_ROTATION : DHIKR_ROTATION.filter((x) => x.sound === 'azkar' || x.sound === 'salawat')
}

/** Whether the installed build carries the adhkar's own recordings (versionCode 18 on). */
function dhikrVoices(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('expo-application') as { nativeBuildVersion?: string | null }
    return Number(app.nativeBuildVersion ?? 0) >= 18
  } catch {
    return false
  }
}


/** The same clock time, a number of minutes earlier, wrapping past midnight. */
function minutesBefore(at: { hour: number; minute: number }, minutes: number) {
  const total = (at.hour * 60 + at.minute - minutes + 24 * 60) % (24 * 60)
  return { hour: Math.floor(total / 60), minute: total % 60 }
}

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
 * Every half hour through the waking day, 8:00 to 22:00: the times the
 * adhkar come, each a different one (see DHIKR_ROTATION).
 */
function everyHalfHour(): { hour: number; minute: number }[] {
  const out: { hour: number; minute: number }[] = []
  for (let at = 8 * 60; at <= 22 * 60; at += 30) out.push({ hour: Math.floor(at / 60), minute: at % 60 })
  return out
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

/**
 * Whether this one is a call rather than a note.
 *
 * The adhan is a call to prayer and the qiyam reminder is a call to stand at
 * night, and neither of them does its job quietly. Everything else is a note.
 */
function callsOut(kind: ReminderKind): boolean {
  return kind === 'adhan' || kind === 'qiyam'
}

/**
 * Which of the phone's volumes a reminder is played at.
 *
 * The alarm stream, at the reader's request: heard on silent and on vibrate,
 * and as loud as the phone's alarm slider says — that slider, not the ringer,
 * is what turns these up or down. Android fixes this per channel, which is
 * why the generation above moves whenever it changes.
 */
function audioFor(_kind: ReminderKind, Notifications: NotificationsApi) {
  return {
    usage: Notifications.AndroidAudioUsage.ALARM,
    contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    flags: {
      enforceAudibility: true,
      requestHardwareAudioVideoSynchronization: false,
    },
  }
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
    // HIGH and not MAX: HIGH is the highest the framework actually acts on —
    // it is what makes a notification take over the top of the screen — and
    // the loudness is not in the importance anyway, it is in `audioFor`.
    importance: callsOut(kind)
      ? Notifications.AndroidImportance.HIGH
      : Notifications.AndroidImportance.DEFAULT,
    sound: soundFile(sound),
    audioAttributes: audioFor(kind, Notifications),
    // The qiyam alarm has to reach someone asleep, and a phone face down in
    // a bed is often felt before it is heard. The others get a single tap,
    // which is a notification clearing its throat.
    vibrationPattern:
      kind === 'qiyam'
        ? [0, 700, 400, 700, 400, 700, 400, 700]
        : [0, 150],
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
/* One booking at a time, so two quick changes cannot interleave their cancels and books. */
let syncing: Promise<boolean> = Promise.resolve(true)

export function syncReminders(): Promise<boolean> {
  syncing = syncing.then(bookAll, bookAll)
  return syncing
}

/** One alarm as booked with the service, held until the whole schedule is known. */
interface Booking { id: string; at: number; sound: string; title: string; body: string }

/** The bookings of the sync under way; null outside one, when they go straight through. */
let queue: Booking[] | null = null

function bookAlarm(id: string, at: number, sound: string, title: string, body: string): void {
  if (queue) queue.push({ id, at, sound, title, body })
  else AdhanAlarm?.schedule(id, at, sound, title, body)
}

/** How long each muezzin's recording runs, in seconds; an unknown one is given the longest. */
const ADHAN_SECONDS: Record<string, number> = {
  adhan_afasy: 257, adhan_classic: 186, adhan_haddad: 155,
  adhan_hussary: 127, adhan_refaat: 204, adhan_trablsy: 241,
  ...Object.fromEntries(REMOTE_ADHANS.map((a) => [a.id, a.seconds])),
}

/** How long the adhan a booking names runs: a bundled one by its name, a downloaded one by its file's («…/adhan_majali.mp3»). */
function adhanSeconds(sound: string): number {
  const id = sound.split('@')[0].split('/').pop()!.replace(/\.mp3$/, '')
  return ADHAN_SECONDS[id] ?? myAdhan(id)?.seconds ?? 260
}

/**
 * Android refuses an app more than five hundred alarms at once, and the
 * refusal would fall on whatever is booked last. The rest of the room is for
 * the notifications booked apart from these (src/timed.ts).
 */
const MOST_ALARMS = 390

/** Over the limit, the adhkar furthest off give way; the next opening books them again. */
function withinLimit(bookings: Booking[]): Booking[] {
  const over = bookings.length - MOST_ALARMS
  if (over <= 0) return bookings
  const dropped = new Set(
    bookings.filter((b) => b.id.startsWith('soft-azkar-')).sort((a, b) => b.at - a.at).slice(0, over),
  )
  return bookings.filter((b) => !dropped.has(b))
}

/**
 * Nothing sounds over the adhan, its dua, the iqama or the qiyam alarm. The service
 * plays whatever came last, so a dhikr falling inside an adhan used to cut
 * it off. Each short reminder («soft-…») that lands inside one of them is
 * moved to a few seconds after it ends instead, so it is still heard.
 * The Fajr tawshih is kept clear the same way of the short dhikr reminders,
 * for as long as it runs.
 */
function keepClearOfCalls(bookings: Booking[]): Booking[] {
  const windows: [number, number][] = []
  const tawashih: [number, number][] = []
  for (const b of bookings) {
    for (const kind of ['fajr', 'maghrib'] as const) {
      if (b.id.startsWith(RECITALS[kind].idPrefix)) tawashih.push([b.at - 30_000, b.at + recitalSeconds(kind) * 1000])
    }
    if (b.id.startsWith('adhan-')) windows.push([b.at - 60_000, b.at + adhanSeconds(b.sound) * 1000])
    else if (b.id.startsWith('dua-')) windows.push([b.at - 30_000, b.at + DUA_AFTER_ADHAN.seconds * 1000])
    else if (b.id.startsWith('iqama-')) windows.push([b.at - 30_000, b.at + 20_000])
    else if (b.id.startsWith('qiyam-')) windows.push([b.at - 30_000, b.at + 90_000])
  }
  return bookings.map((b) => {
    if (!b.id.startsWith('soft-')) return b
    let at = b.at
    // Twice over: moved past one call, it might land in the next.
    const recital = b.id.startsWith(RECITALS.fajr.idPrefix) || b.id.startsWith(RECITALS.maghrib.idPrefix)
    const around = recital ? windows : [...windows, ...tawashih]
    for (let pass = 0; pass < 2; pass++) {
      for (const [from, to] of around) if (at >= from && at < to) at = to + 15_000
    }
    return at === b.at ? b : { ...b, at }
  })
}

async function bookAll(): Promise<boolean> {
  queue = []
  try {
    return await bookAllNow()
  } finally {
    const held = queue
    queue = null
    for (const b of withinLimit(keepClearOfCalls(held))) AdhanAlarm?.schedule(b.id, b.at, b.sound, b.title, b.body)
  }
}

async function bookAllNow(): Promise<boolean> {
  const Notifications = loadNotifications()
  if (!Notifications) return false

  const state = useReminders.getState()
  const anyOn =
    state.salawat.enabled || state.adhan.enabled ||
    state.qiyam.enabled || state.azkar.enabled ||
    state.ayahEnabled || useMorningRecitation.getState().enabled ||
    useFajrTawashih.getState().enabled || useMaghribIbtihalat.getState().enabled || anyTimedOn()

  // Clearing ours and booking nothing is the whole job when all are off.
  await cancelAll()
  // The card in the shade stands apart from the reminders: it can be on
  // with every one of them off. A failure here must not cost them.
  await bookPrayerBar().catch(() => {})
  if (!anyOn) return true

  const allowed = await ensureNotificationPermission()
  if (!allowed) return false

  // The adhkar and duas of their own hours. A failure here must not cost the rest.
  await bookTimed().catch(() => {})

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
    // With the alarm service they ring on the alarm volume at the reader's
    // level (bookNativeDhikr); without it, as ordinary notifications.
    // The adhkar: every half hour a different one, in its own voice.
    if (state.azkar.enabled) {
      const times = everyHalfHour()
      if (AdhanAlarm && nativeLevels()) {
        bookNativeDhikr(times)
      } else {
        await ensureChannel('azkar')
        for (let i = 0; i < times.length; i++) {
          await daily('azkar', i, times[i].hour, times[i].minute, 'ذِكر', DHIKR_ROTATION[i % DHIKR_ROTATION.length].text)
        }
      }
    }

    // The prayer times move a little each day, so these are rebuilt from
    // today's whenever the app is opened.
    // A qiyam alarm set to a fixed hour needs no almanac, so it does not
    // drag a network call behind it.
    const prayerDhikr = state.azkar.enabled && !!AdhanAlarm && nativeLevels()
    const needTimings =
      state.adhan.enabled || prayerDhikr || (state.qiyam.enabled && state.qiyamMode !== 'fixed')
    // The same city and authority the prayer times screen shows, so the
    // adhan does not go off at a time the app is not displaying.
    const place = usePrayerSettings.getState()
    const timings = needTimings
      ? await getPrayerTimes(place.city, place.country, place.method)
      : null

    if (state.adhan.enabled && timings) {
      await ensureChannel('adhan')

      /*
       * The warning that the adhan is coming.
       *
       * On its own channel, at its own volume: it is a reminder to get ready,
       * not the call itself, and hearing the muezzin twice would teach the
       * reader to stop listening to him. It is left on screen rather than
       * dismissed on its own, so a glance at the phone in the minutes that
       * follow still says how long is left.
       */
      const warn = state.preAdhanMinutes
      if (warn > 0 && Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(PREPARE_CHANNEL, {
          name: 'قبل الأذان',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 120],
        })
      }

      for (let i = 0; i < PRAYERS.length; i++) {
        const at = parseTime(timings[PRAYERS[i].key])
        if (!at) continue
        // The dawn adhan, when it has been turned off on its own.
        if (PRAYERS[i].key === 'Fajr' && useReminders.getState().fajrOff) continue

        if (warn > 0) {
          const early = minutesBefore(at, warn)
          await Notifications.scheduleNotificationAsync({
            identifier: `adhan-prepare-${i}`,
            content: {
              title: `صلاة ${PRAYERS[i].label} بعد ${toArabicNum(warn)} دقائق`,
              body: `الأذان عند ${toArabicNum(at.hour)}:${toArabicNum(String(at.minute).padStart(2, '0'))} — استعدّ`,
              sound: true,
              sticky: true,
              autoDismiss: false,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: early.hour,
              minute: early.minute,
              channelId: Platform.OS === 'android' ? PREPARE_CHANNEL : undefined,
            },
          })
        }

        if (!AdhanAlarm) {
          await daily(
            'adhan', i, at.hour, at.minute,
            `حان الآن موعد صلاة ${PRAYERS[i].label}`,
            'حيّ على الصلاة، حيّ على الفلاح',
          )
        }
      }

      if (AdhanAlarm) await bookNativeAdhan(timings, place)
      if (AdhanAlarm && state.iqama) await bookNativeIqama(timings, place)
    }

    // A dhikr during each prayer, three minutes after its iqama.
    if (prayerDhikr && timings) await bookPrayerDhikr(timings, place).catch(() => {})

    if (state.qiyam.enabled) {
      await ensureChannel('qiyam')

      /*
       * A time the reader set outranks the almanac.
       *
       * Where they have not set one, the API gives the last third outright;
       * working it out from Isha and Fajr is only the fallback for when it
       * does not.
       */
      const at = state.qiyamMode === 'fixed'
        ? { hour: state.qiyamHour, minute: state.qiyamMinute }
        : parseTime(timings?.Lastthird) ?? lastThirdOfNight(timings, state.qiyamHour)

      const sound = chosenSound('qiyam')
      const channel = Platform.OS === 'android'
        ? channelId('qiyam', sound)
        : undefined
      const body = state.qiyamMode === 'fixed'
        ? 'قُم فقد حان الوقت الذي اخترته'
        : 'ينزل ربّنا إلى السماء الدنيا في الثلث الأخير من الليل'

      if (AdhanAlarm) {
        await bookNativeQiyam(timings, place, body)
      } else {
      /*
       * One ring a night, the whole recording, on the alarm stream. Pressing
       * a button or touching the notification quiets it, as with any alarm.
       *
       * `alarmClock` keeps Doze from holding it back at exactly the hour it
       * matters; without the exact-alarm permission Android falls back to its
       * best effort.
       */
      await Notifications.scheduleNotificationAsync({
        identifier: 'qiyam-0',
        content: { title: 'قيام الليل', body, sound: soundFile(sound) },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: at.hour,
          minute: at.minute,
          channelId: channel,
          delivery: 'alarmClock',
        },
      })
      }
    }

    // «آيات في يومك»: verses by topic, a few times a day, a week ahead.
    // A failure here must not cost the morning recitation booked after it.
    if (state.ayahEnabled) await bookAyahs().catch(() => {})

    await bookMorningRecitation()
    await bookRecital('fajr').catch(() => {})
    await bookRecital('maghrib').catch(() => {})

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
/** The sample's own stop, so a new one cuts the last rather than both playing. */
let previewStop: ReturnType<typeof setTimeout> | null = null

/**
 * A few seconds of a reminder's sound at its chosen level — for the volume
 * bars, where the point is to hear the loudness, not the whole adhan.
 */
export function previewLevel(kind: PreviewKind, key: VolumeKey = kind): void {
  if (previewStop) clearTimeout(previewStop)
  try { AdhanAlarm?.stop() } catch { /* nothing playing */ }
  // A beat for the old one to let go of the alarm volume before the new one sets it.
  setTimeout(() => {
    if (kind === 'morning') previewMorningRecitation()
    else if (kind === 'tawashih') previewRecital('fajr')
    else if (kind === 'ibtihalat') previewRecital('maghrib')
    else if (kind === 'ayah') void previewAyah()
    else if (kind === 'dua') previewDua()
    else void previewReminder(kind, key)
  }, 250)
  previewStop = setTimeout(() => {
    previewStop = null
    try { AdhanAlarm?.stop() } catch { /* already done */ }
  }, 8000)
}

export async function previewReminder(
  kind: ReminderKind, key: VolumeKey = kind, voice: AdhanKey = key === 'fajr' ? 'fajr' : 'adhan',
): Promise<boolean> {
  // The adhan and qiyam are played by the alarm service; try them the same way.
  if (AdhanAlarm && callsOut(kind)) {
    const label = kind === 'adhan'
      ? adhanFor(voice, useReminders.getState().sound).label
      : soundFor(kind, chosenSound(kind)).label
    // The qiyam is tried at the level it will ring at.
    // Tried at the level it will ring at — the adhan's, or Fajr's.
    return AdhanAlarm.playNow(alarmSound(kind, key, voice), CHANNEL_NAME[kind], label)
  }
  // The adhkar and salawat too, when they ring through the alarm service.
  if (AdhanAlarm && nativeLevels() && (kind === 'salawat' || kind === 'azkar')) {
    return AdhanAlarm.playNow(alarmSound(kind), CHANNEL_NAME[kind], soundFor(kind, chosenSound(kind)).label)
  }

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

/*
 * The adhan and the qiyam, played to the end by the native alarm service
 * rather than as a notification's sound, which the first button press cuts
 * off. Booked a week ahead from each day's own times; every app open books
 * the week again.
 */
const AHEAD_DAYS = 7

type Place = { city: string; country: string; method: number }

function dayKey(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}

function atTime(day: Date, t: { hour: number; minute: number }): number {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), t.hour, t.minute, 0, 0).getTime()
}

/** Each day's times for the days ahead, from the month calendars they fall in. */
async function timingsAhead(place: Place, days: number): Promise<Record<string, PrayerTimings>> {
  const today = new Date()
  const months = new Set<string>()
  for (let d = -1; d <= days; d++) {
    const x = addDays(today, d)
    months.add(`${x.getFullYear()}-${x.getMonth() + 1}`)
  }
  const out: Record<string, PrayerTimings> = {}
  for (const m of months) {
    const [y, mo] = m.split('-').map(Number)
    Object.assign(out, await getPrayerMonth(y, mo, place.city, place.country, place.method))
  }
  return out
}

/**
 * A chosen adhan that is not on the phone (its files cleared, or the settings
 * restored onto a new one): fetched in the background and booked again. Until
 * then `alarmSound` calls the prayer in a voice that is in the app.
 */
function fetchMissingAdhans(): void {
  if (!nativeAlarmFiles()) return
  const { sound, duaAfterAdhan } = useReminders.getState()
  const wanted = ADHAN_KEYS.map((key) => adhanFor(key, sound).id)
  if (duaAfterAdhan) wanted.push(DUA_AFTER_ADHAN.id)
  for (const id of new Set(wanted)) {
    const adhan = remoteAdhan(id)
    if (!adhan || savedAdhan(id)) continue
    void offerDownload(`adhan-${id}`, {
      what: id === DUA_AFTER_ADHAN.id ? adhan.label : `أذان «${adhan.label}» اللي اخترته`,
      url: adhanUrl(adhan),
      note: id === DUA_AFTER_ADHAN.id
        ? 'الملف مش موجود على الموبايل، ومش هيشتغل لحد ما يتحمّل.'
        : 'الملف مش موجود على الموبايل، ولحد ما يتحمّل هيأذّن الصوت الأساسي.',
    }).then((ok) => (ok ? downloadAdhan(id).then(() => syncReminders()) : null)).catch(() => { /* tried again at the next opening */ })
  }
}

/** Between the adhan's last word and the dua: an alarm can start a second or two late. */
const DUA_GAP_SECONDS = 4

const DUA_TEXT = 'اللهم ربَّ هذه الدعوة التامة، والصلاة القائمة'

async function bookNativeAdhan(today: PrayerTimings, place: Place): Promise<void> {
  if (!AdhanAlarm) return
  fetchMissingAdhans()
  const ahead = await timingsAhead(place, AHEAD_DAYS)
  // Each prayer in its own voice, and Fajr at a level of its own too: it comes in the quiet of the night.
  const sounds = PRAYERS.map((p) =>
    alarmSound('adhan', p.key === 'Fajr' ? 'fajr' : 'adhan', p.key.toLowerCase() as AdhanKey))
  const dua = useReminders.getState().duaAfterAdhan && nativeAlarmFiles() ? savedAdhan(DUA_AFTER_ADHAN.id) : null
  // At its own level, but at dawn never louder than the Fajr adhan before it.
  const { volume } = useReminders.getState()
  const duaAtFajr: VolumeKey = volumeOf('fajr', volume) < volumeOf('dua', volume) ? 'fajr' : 'dua'
  const now = Date.now()
  for (let d = 0; d < AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    const timings = ahead[dayKey(day)] ?? today
    for (let i = 0; i < PRAYERS.length; i++) {
      const t = parseTime(timings[PRAYERS[i].key])
      if (!t) continue
      if (PRAYERS[i].key === 'Fajr' && useReminders.getState().fajrOff) continue
      const at = atTime(day, t)
      // The dua as the voice falls silent. Looked at before the adhan's own
      // time: the app opened during the adhan must not lose the dua after it.
      const after = at + (adhanSeconds(sounds[i]) + DUA_GAP_SECONDS) * 1000
      if (dua && after > now) {
        bookAlarm(
          `dua-${d}-${i}`, after, fileAlarmSound(dua, PRAYERS[i].key === 'Fajr' ? duaAtFajr : 'dua'),
          DUA_AFTER_ADHAN.label, DUA_TEXT,
        )
      }
      if (at <= now) continue
      bookAlarm(
        `adhan-${d}-${i}`, at, sounds[i],
        `حان الآن موعد صلاة ${PRAYERS[i].label}`,
        'حيّ على الصلاة، حيّ على الفلاح',
      )
    }
  }
}

/**
 * How long after the adhan the iqama is called: twenty minutes at Fajr, when
 * people are still waking and walking to the mosque; ten at Maghrib, whose
 * time is short; a quarter of an hour for the rest.
 */
function iqamaAfterMinutes(prayer: (typeof PRAYERS)[number]['key']): number {
  return prayer === 'Fajr' ? 20 : prayer === 'Maghrib' ? 10 : 15
}

/** How long after «قد قامت الصلاة» a dhikr is heard, while the prayer is being prayed. */
const DHIKR_AFTER_IQAMA_MINUTES = 3

/**
 * The iqama's recording as a file the alarm service can open. It is not one
 * of the sounds compiled into the APK, so expo-asset copies it out to the
 * cache once and hands back its file:// path — which the service plays from
 * versionCode 16 on (nativeAlarmFiles), with no new build needed.
 */
async function iqamaFile(): Promise<string | null> {
  if (!nativeAlarmFiles()) return null
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { Asset } = require('expo-asset') as typeof import('expo-asset')
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system')
    /*
     * Kept in the app's own documents, not the cache expo-asset copies to.
     * The alarm is booked a week ahead, and Android may empty the cache at
     * any time in between: the iqama then fired onto a missing file and
     * stopped without a sound. The documents folder is cleared only when
     * the app is.
     */
    const kept = new File(Paths.document, 'iqama.mp3')
    if (kept.exists && kept.size > 1024) return kept.uri
    const asset = await Asset.fromModule(require('../assets/sounds/iqama.mp3')).downloadAsync()
    /* eslint-enable @typescript-eslint/no-require-imports */
    const path = asset.localUri ?? null
    if (!path || !(path.startsWith('file:') || path.startsWith('/'))) return null
    const copy = new File(path.startsWith('/') ? `file://${path}` : path)
    if (kept.exists) kept.delete()
    copy.copy(kept)
    return kept.exists ? kept.uri : path
  } catch {
    return null
  }
}

/**
 * «قد قامت الصلاة», a quarter of an hour after each adhan, a week ahead like
 * the adhan itself and at the adhan's level (Fajr's own for Fajr). Left out
 * where the adhan is: Fajr when it has been turned off on its own.
 */
async function bookNativeIqama(today: PrayerTimings, place: Place): Promise<void> {
  if (!AdhanAlarm) return
  // From build 23 the iqama is in the app like the adhan, played by name;
  // the builds before it play it from a file kept in the app's documents.
  const file = nativeBuildAtLeast(IQAMA_BUNDLED_FROM) ? 'iqama' : await iqamaFile()
  if (!file) return
  const ahead = await timingsAhead(place, AHEAD_DAYS)
  const vol = useReminders.getState().volume
  const level = (key: VolumeKey) => `${file}@${volumeOf(key, vol).toFixed(2)}`
  const now = Date.now()
  for (let d = 0; d < AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    const timings = ahead[dayKey(day)] ?? today
    for (let i = 0; i < PRAYERS.length; i++) {
      const t = parseTime(timings[PRAYERS[i].key])
      if (!t) continue
      const fajr = PRAYERS[i].key === 'Fajr'
      if (fajr && useReminders.getState().fajrOff) continue
      const at = atTime(day, t) + iqamaAfterMinutes(PRAYERS[i].key) * 60_000
      if (at <= now) continue
      bookAlarm(
        `iqama-${d}-${i}`, at, level(fajr ? 'fajr' : 'adhan'),
        `إقامة صلاة ${PRAYERS[i].label}`,
        'قد قامت الصلاة، قد قامت الصلاة',
      )
    }
  }
}

/**
 * A dhikr three minutes after each iqama — the istighfar, the salawat, the
 * hawqala and the rest in turn — so it is heard while the prayer is prayed.
 * Timed from the iqama's hour whether or not the iqama itself is sounded,
 * and booked a week ahead like it. Through the alarm service, at the adhkar's
 * own level; like every soft sound, the power button stops it.
 */
async function bookPrayerDhikr(today: PrayerTimings, place: Place): Promise<void> {
  if (!AdhanAlarm) return
  const rotation = dhikrRotation()
  const v = volumeOf('azkar', useReminders.getState().volume)
  const ahead = await timingsAhead(place, AHEAD_DAYS)
  const now = Date.now()
  let n = 0
  for (let d = 0; d < AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    const timings = ahead[dayKey(day)] ?? today
    for (let i = 0; i < PRAYERS.length; i++) {
      // Counted on across the days, so a prayer does not bring the same dhikr every day.
      const dhikr = rotation[n++ % rotation.length]
      const t = parseTime(timings[PRAYERS[i].key])
      if (!t) continue
      const at = atTime(day, t)
        + (iqamaAfterMinutes(PRAYERS[i].key) + DHIKR_AFTER_IQAMA_MINUTES) * 60_000
      if (at <= now) continue
      bookAlarm(
        `soft-prayer-azkar-${d}-${i}`, at,
        v < 1 ? `${dhikr.sound}@${v.toFixed(2)}` : dhikr.sound,
        'ذِكر', dhikr.text,
      )
    }
  }
}

/** "٣:١٤ م": the hour as the reader's clock on the wall says it. */
function clockLabel(t: { hour: number; minute: number }): string {
  const h = t.hour % 12 || 12
  return `${toArabicNum(h)}:${toArabicNum(String(t.minute).padStart(2, '0'))} ${t.hour < 12 ? 'ص' : 'م'}`
}

/**
 * The next prayer kept in the notification shade: "العصر الساعة ٣:١٤ م" over
 * a countdown the system ticks itself. A week of times is handed over at
 * once, so the card moves on from prayer to prayer with the app closed; it is
 * refreshed whenever the app opens. Android only, and only from the build
 * that carries it.
 */
async function bookPrayerBar(): Promise<void> {
  const show = AdhanAlarm?.showPrayerBar
  const hide = AdhanAlarm?.hidePrayerBar
  if (!AdhanAlarm || !show || !hide) return
  if (!useReminders.getState().prayerBar) {
    hide.call(AdhanAlarm)
    return
  }
  // No permission prompt from here: this runs on every start. Without the
  // permission the system simply does not show it; the switch asks.
  const place = usePrayerSettings.getState()
  const ahead = await timingsAhead(place, AHEAD_DAYS)
  const now = Date.now()
  const entries: { at: number; title: string; name: string; time: string }[] = []
  for (let d = 0; d <= AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    const timings = ahead[dayKey(day)]
    if (!timings) continue
    for (const p of PRAYERS) {
      const t = parseTime(timings[p.key])
      if (!t) continue
      const at = atTime(day, t)
      if (at > now) entries.push({ at, title: `${p.label} الساعة ${clockLabel(t)}`, name: p.label, time: clockLabel(t) })
    }
  }
  // Nothing to go on (no connection and nothing saved): leave what is showing.
  if (entries.length) show.call(AdhanAlarm, JSON.stringify(entries))
}

async function bookNativeQiyam(
  today: PrayerTimings | null, place: Place, body: string,
): Promise<void> {
  if (!AdhanAlarm) return
  const state = useReminders.getState()
  const ahead = state.qiyamMode === 'fixed' ? {} : await timingsAhead(place, AHEAD_DAYS)
  const sound = qiyamAlarmSound()
  const now = Date.now()
  // Night n runs from the evening of day n-1 into the morning of day n.
  for (let d = 0; d <= AHEAD_DAYS; d++) {
    const morning = addDays(new Date(), d)
    const evening = addDays(morning, -1)
    const timings = ahead[dayKey(evening)] ?? today
    const t = state.qiyamMode === 'fixed'
      ? { hour: state.qiyamHour, minute: state.qiyamMinute }
      : parseTime(timings?.Lastthird) ?? lastThirdOfNight(timings, state.qiyamHour)
    const at = atTime(t.hour >= 12 ? evening : morning, t)
    if (at <= now) continue
    bookAlarm(`qiyam-${d}`, at, sound, 'قيام الليل', body)
  }
}

/**
 * «ورد الصبح»: al-Banna every morning at the reader's hour, from the file
 * they downloaded, played to its end by the alarm service — on the alarm
 * stream at its own level from build 16, quietly on the media stream before
 * that (see AdhanService.playFile and `fileAlarmSound`). Booked a week ahead like
 * the adhan, and booked again whenever the app opens.
 *
 * Nothing is booked until the surah is on the phone: a morning with no
 * connection would otherwise be a silent alarm. Without the native module
 * (iOS, Expo Go) it is a plain notification that opens the app.
 */
async function bookMorningRecitation(): Promise<void> {
  const m = useMorningRecitation.getState()
  if (!m.enabled) return
  const file = savedRecitation(m.style, m.surah)
  if (!file) return
  const surahName = SURAH_NAMES[m.surah] ?? ''
  const title = 'ورد الصبح'
  const body = `سورة ${surahName} · الشيخ محمود علي البنا`

  if (AdhanAlarm) {
    const now = Date.now()
    const sound = fileAlarmSound(file, 'morning')
    for (let d = 0; d <= AHEAD_DAYS; d++) {
      const at = atTime(addDays(new Date(), d), { hour: m.hour, minute: m.minute })
      if (at <= now) continue
      // «soft-»: any button on the phone stops it, like the light reminders.
      // The ids of earlier versions («morning-<d>») go with the native
      // cancelAll, which clears every alarm the module holds.
      bookAlarm(`soft-morning-${d}`, at, sound, title, body)
    }
    return
  }

  const Notifications = loadNotifications()
  if (!Notifications) return
  await Notifications.scheduleNotificationAsync({
    identifier: 'morning-recitation',
    content: { title, body: `${body} — افتح التطبيق للاستماع`, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: m.hour,
      minute: m.minute,
    },
  })
}

/**
 * «تواشيح الفجر» and «ابتهالات قبل المغرب»: each started its own length ahead
 * of its prayer so it ends as the adhan begins (which would cut it off
 * anyway), every day a week ahead, from the file downloaded when it was
 * turned on. Only with the alarm service (Android): a recording played to its
 * end, not a notification's chime. Nothing is booked until the file is on the
 * phone.
 */
async function bookRecital(kind: RecitalKind): Promise<void> {
  if (!RECITAL_STORES[kind].getState().enabled || !AdhanAlarm) return
  const file = savedRecital(kind)
  if (!file) return
  // A new recording on R2, or one not measured yet: fetched and measured in
  // the background, then booked again at its own length.
  void refreshRecital(kind).then((changed) => { if (changed) void syncReminders() })
  const r = RECITALS[kind]
  const place = usePrayerSettings.getState()
  const ahead = await timingsAhead(place, AHEAD_DAYS)
  const now = Date.now()
  const sound = fileAlarmSound(file, kind === 'fajr' ? 'tawashih' : 'ibtihalat')
  for (let d = 0; d <= AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    const t = parseTime(ahead[dayKey(day)]?.[r.prayer])
    if (!t) continue
    const at = atTime(day, t) - recitalSeconds(kind) * 1000
    if (at <= now) continue
    bookAlarm(`${r.idPrefix}${d}`, at, sound, r.title, r.body)
  }
}

/** Plays one of the two recitals now, the way the alarm will — to try it. */
export function previewRecital(kind: RecitalKind): boolean {
  const file = savedRecital(kind)
  if (!file || !AdhanAlarm) return false
  return AdhanAlarm.playNow(fileAlarmSound(file, kind === 'fajr' ? 'tawashih' : 'ibtihalat'), RECITALS[kind].title, 'تجربة')
}

/** Plays the morning recitation now, the way the alarm will — to try it. */
export function previewMorningRecitation(): boolean {
  const m = useMorningRecitation.getState()
  const file = savedRecitation(m.style, m.surah)
  if (!file || !AdhanAlarm) return false
  return AdhanAlarm.playNow(fileAlarmSound(file, 'morning'), 'ورد الصبح', `سورة ${SURAH_NAMES[m.surah] ?? ''}`)
}

/** Stops whatever the alarm service is playing. */
export function stopMorningRecitation(): void {
  try { AdhanAlarm?.stop() } catch { /* nothing playing */ }
}

/**
 * The qiyam sound as the alarm service takes it: the recording, and how loud
 * — «qiyam_alarm@0.5» rings at half the alarm volume. A build from before the
 * level existed would look the name up with the «@…» on it and find nothing,
 * so it is only added when the reader actually lowered it.
 */
function qiyamAlarmSound(): string {
  return alarmSound('qiyam')
}

/**
 * Whether the installed build's alarm service understands a level in the
 * sound's name («qiyam@0.50»). It arrived with versionCode 11; an older APK
 * that gets this code as an over-the-air update would look the name up with
 * the «@…» on it, find nothing, and ring silently. Unknown means no.
 */
export function nativeLevels(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('expo-application') as { nativeBuildVersion?: string | null }
    return Number(app.nativeBuildVersion ?? 0) >= 11
  } catch {
    return false
  }
}

/**
 * Any reminder's sound for the alarm service, with its level when below the
 * loudest. `key` picks whose level: the dawn adhan keeps one of its own.
 * `voice` picks whose adhan, as every prayer can have its own.
 */
function alarmSound(
  kind: ReminderKind, key: VolumeKey = kind, voice: AdhanKey = key === 'fajr' ? 'fajr' : 'adhan',
): string {
  let sound = chosenSound(kind)
  if (kind === 'adhan') {
    const chosen = useReminders.getState().sound
    const pick = adhanFor(voice, chosen)
    if (!remoteAdhan(pick.id) && !myAdhan(pick.id)) {
      sound = pick.id
    } else {
      const file = nativeAlarmFiles() ? savedAdhan(pick.id) : null
      // Not on the phone: `sound` stays a bundled adhan, never a silent alarm.
      if (file) return fileAlarmSound(file, key)
    }
  }
  const v = volumeOf(key, useReminders.getState().volume)
  return v < 1 && nativeLevels() ? `${sound}@${v.toFixed(2)}` : sound
}

/** The dua after the adhan, now, at its level; nothing when it is not on the phone. */
function previewDua(): void {
  const file = nativeAlarmFiles() ? savedAdhan(DUA_AFTER_ADHAN.id) : null
  if (file) AdhanAlarm?.playNow(fileAlarmSound(file, 'dua'), DUA_AFTER_ADHAN.label, DUA_TEXT)
}

/** What a volume line can try: a reminder's sound, the dua, or a recitation. */
export type PreviewKind = ReminderKind | 'dua' | 'morning' | 'ayah' | 'tawashih' | 'ibtihalat'

/**
 * Whether the installed build's alarm service plays a downloaded file at a
 * level on the alarm stream («file:///…/067.mp3@0.60»). It arrived with
 * versionCode 16; an older APK would take the «@…» as part of the path, fail
 * to open it, and stay silent. Unknown means no.
 */
/** The first build that carries iqama.mp3 among its own sounds. */
const IQAMA_BUNDLED_FROM = 23

function nativeBuildAtLeast(n: number): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('expo-application') as { nativeBuildVersion?: string | null }
    return Number(app.nativeBuildVersion ?? 0) >= n
  } catch {
    return false
  }
}

export function nativeAlarmFiles(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('expo-application') as { nativeBuildVersion?: string | null }
    return Number(app.nativeBuildVersion ?? 0) >= 16
  } catch {
    return false
  }
}

/**
 * A downloaded recitation as the alarm service takes it: the path, and from
 * build 16 its level — which also moves it onto the alarm stream. Before
 * that, the plain path: the old quiet play on the media stream.
 */
function fileAlarmSound(path: string, key: VolumeKey): string {
  if (!nativeAlarmFiles()) return path
  const v = volumeOf(key, useReminders.getState().volume)
  return `${path}@${v.toFixed(2)}`
}

/*
 * «آيات في يومك».
 *
 * A verse for a state of the heart — sadness, thanks, provision, fear,
 * patience, repentance, du'a — a few times a day. The topics take turns, and
 * each topic walks through its verses in a shuffled order, so the same one
 * does not come back for days. Everything is worked out from the date, so a
 * booking made tonight and one made tomorrow agree on what each slot says.
 */

/** The hours, by how many a day; one a day is at the reader's own hour. */
const AYAH_HOURS: Record<number, number[]> = {
  2: [9, 18],
  3: [9, 14, 20],
  4: [8, 12, 16, 20],
  5: [8, 11, 14, 17, 20],
}

export function ayahHours(perDay: number, hour: number): number[] {
  return perDay <= 1 ? [hour] : AYAH_HOURS[Math.min(5, perDay)] ?? [hour]
}

/** The ids the plain notifications are booked under: day × slot. */
const AYAH_DAYS_MAX = 8
const AYAH_SLOTS_MAX = 5

/** A fixed shuffle of 0..n-1, different for each seed. */
function shuffled(n: number, seed: number): number[] {
  const out = Array.from({ length: n }, (_, i) => i)
  let x = (seed * 2654435761) >>> 0 || 1
  for (let i = n - 1; i > 0; i--) {
    // xorshift32: enough to deal a deck, and the same on every phone.
    x ^= x << 13; x >>>= 0
    x ^= x >>> 17
    x ^= x << 5; x >>>= 0
    const j = x % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The verse for the `seq`-th slot since the epoch, from the chosen topics. */
export function ayahForSlot(seq: number, topics: AyahTopic[]): { topic: AyahTopic; verse: ThemedAyah } {
  const list = topics.length ? topics : AYAH_TOPICS.map((t) => t.id)
  const topic = list[seq % list.length]
  const verses = THEMED_AYAHS[topic]
  // How many times this topic has come up before: its place in its own walk.
  const turn = Math.floor(seq / list.length)
  const round = Math.floor(turn / verses.length)
  const order = shuffled(verses.length, round * 31 + AYAH_TOPICS.findIndex((t) => t.id === topic) + 1)
  return { topic, verse: verses[order[turn % verses.length]] }
}

function verseRef(v: ThemedAyah): string {
  const name = SURAH_NAMES[v.s] ?? ''
  return v.to
    ? `سورة ${name} · الآيات ${toArabicNum(v.a)}–${toArabicNum(v.to)}`
    : `سورة ${name} · آية ${toArabicNum(v.a)}`
}

function verseBody(v: ThemedAyah): string {
  const text = v.text.length > 220 ? v.text.slice(0, 220).trimEnd() + ' …' : v.text
  return `${text}\n${verseRef(v)}`
}

/** Days since the epoch, in local time. */
function dayNumber(d: Date): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000)
}

/** Resolves to the value, or null once `ms` have passed. */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, () => { clearTimeout(t); resolve(null) })
  })
}

/** The key the reader's yes to downloading the reminders' ayat is kept under. */
const AYAH_FILES = 'ayah-reminder'
const AYAH_FILES_ASK = {
  what: 'تلاوة «آيات في يومك»',
  note: 'كل آية ملف صغير بينزل مرة واحدة، والآيات الجاية هتتحمّل لوحدها بعد كده. لو مش عايز، الآية هتوصلك إشعار مكتوب من غير صوت.',
}

/** The question is up: booking again meanwhile does not wait on it twice. */
let offeringAyahs = false

/** Offers the ayat's recitation in its own time, and books again on a yes. */
function offerAyahFiles(): void {
  if (offeringAyahs || !canStoreFiles()) return
  offeringAyahs = true
  void offerDownload(AYAH_FILES, AYAH_FILES_ASK, true)
    .then((ok) => { if (ok) void syncReminders() })
    .finally(() => { offeringAyahs = false })
}

/**
 * The reader's chosen reciter's file for a verse, fetching it, with `fetch`,
 * when it is not on the phone yet. Null when it cannot be had now (offline,
 * no storage, not agreed to) — then the slot is a plain notification.
 */
async function ayahFile(v: ThemedAyah, fetch: boolean): Promise<string | null> {
  // The reciter is read from storage on launch; a booking made in the first
  // moment waits for it rather than ringing in the default voice.
  const p = useAyahAudio.persist
  if (p && !p.hasHydrated()) {
    await new Promise<void>((resolve) => {
      const off = p.onFinishHydration(() => { off(); resolve() })
      setTimeout(resolve, 2000)
    })
  }
  const voice = useAyahAudio.getState().voice
  const here = savedAyah(voice, v.s, v.play ?? v.a)
  if (here || !fetch) return here
  const path = await within(ensureAyah(voice, v.s, v.play ?? v.a), 10_000)
  // A remote URL is what ensureAyah gives without storage; the alarm service plays files only.
  return path && (path.startsWith('file:') || path.startsWith('/')) ? path : null
}

async function bookAyahs(): Promise<void> {
  const state = useReminders.getState()
  const hours = ayahHours(state.ayahPerDay ?? 1, state.ayahHour)
  const topics = state.ayahTopics?.length ? state.ayahTopics : AYAH_TOPICS.map((t) => t.id)
  const Notifications = loadNotifications()

  if (Notifications && Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(AYAH_CHANNEL, {
      name: 'آيات في يومك',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 120],
    })
  }

  // iOS holds 64 pending notifications in all; the ayahs keep to a few days there.
  const days = Platform.OS === 'ios' ? 3 : AHEAD_DAYS
  const now = Date.now()
  // Only with the reader's yes. Once one download fails (no connection), the rest are not tried this round.
  const agreed = !!AdhanAlarm && (await downloadAllowed(AYAH_FILES))
  let canFetch = agreed

  for (let d = 0; d < days; d++) {
    const day = addDays(new Date(), d)
    for (let i = 0; i < hours.length; i++) {
      const at = atTime(day, { hour: hours[i], minute: 0 })
      if (at <= now) continue
      const { topic, verse } = ayahForSlot(dayNumber(day) * hours.length + i, topics)
      const title = AYAH_TOPICS.find((t) => t.id === topic)?.title ?? 'آية'
      const body = verseBody(verse)

      // Recited, through the alarm service, when the verse can be had as a file.
      if (AdhanAlarm) {
        const file = await ayahFile(verse, canFetch)
        if (file) {
          bookAlarm(`soft-ayah-${d}-${i}`, at, fileAlarmSound(file, 'ayah'), title, body)
          continue
        }
        canFetch = false
        if (!agreed) offerAyahFiles()
      }

      if (!Notifications) continue
      await Notifications.scheduleNotificationAsync({
        identifier: `ayah-${d}-${i}`,
        content: { title, body, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId: Platform.OS === 'android' ? AYAH_CHANNEL : undefined,
        },
      })
    }
  }
}

/** A verse from the chosen topics in the chosen voice, at its level — to try. */
async function previewAyah(): Promise<boolean> {
  if (!AdhanAlarm) return false
  const state = useReminders.getState()
  const { topic, verse } = ayahForSlot(dayNumber(new Date()) * 7 + new Date().getHours(), state.ayahTopics ?? [])
  let file = await ayahFile(verse, false)
  if (!file && canStoreFiles() && (await allowDownload(AYAH_FILES, AYAH_FILES_ASK))) file = await ayahFile(verse, true)
  if (!file) return false
  const title = AYAH_TOPICS.find((t) => t.id === topic)?.title ?? 'آية'
  return AdhanAlarm.playNow(fileAlarmSound(file, 'ayah'), title, verseRef(verse))
}

/**
 * The adhkar through the alarm service, a week ahead: each slot the next
 * dhikr in DHIKR_ROTATION, with its own recording and words. Counted on
 * across the days, so the same hour does not bring the same dhikr every day.
 */
function bookNativeDhikr(times: { hour: number; minute: number }[]): void {
  if (!AdhanAlarm) return
  const rotation = dhikrRotation()
  const v = volumeOf('azkar', useReminders.getState().volume)
  const now = Date.now()
  let n = 0
  for (let d = 0; d < AHEAD_DAYS; d++) {
    const day = addDays(new Date(), d)
    for (let i = 0; i < times.length; i++) {
      const dhikr = rotation[n++ % rotation.length]
      const at = atTime(day, times[i])
      if (at <= now) continue
      bookAlarm(`soft-azkar-${d}-${i}`, at, v < 1 ? `${dhikr.sound}@${v.toFixed(2)}` : dhikr.sound, 'ذِكر', dhikr.text)
    }
  }
}

/** Takes back everything this module booked, and nothing else. */
export async function cancelAll(): Promise<void> {
  try { AdhanAlarm?.cancelAll() } catch { /* nothing booked */ }
  await cancelTimed().catch(() => {})

  const Notifications = loadNotifications()
  if (!Notifications) return

  // The warnings before the adhan, which are not booked under a kind.
  for (let i = 0; i < PRAYERS.length; i++) {
    try {
      await Notifications.cancelScheduledNotificationAsync(`adhan-prepare-${i}`)
    } catch {
      // Nothing booked under that id.
    }
  }

  try {
    await Notifications.cancelScheduledNotificationAsync('ayah-of-day')
  } catch {
    // Nothing booked under that id.
  }

  // «آيات في يومك» as plain notifications, day × slot.
  for (let d = 0; d < AYAH_DAYS_MAX; d++) {
    for (let i = 0; i < AYAH_SLOTS_MAX; i++) {
      try {
        await Notifications.cancelScheduledNotificationAsync(`ayah-${d}-${i}`)
      } catch {
        // Nothing booked under that id.
      }
    }
  }

  try {
    await Notifications.cancelScheduledNotificationAsync('morning-recitation')
  } catch {
    // Nothing booked under that id.
  }

  for (let night = 0; night < LEGACY_QIYAM_NIGHTS; night++) {
    for (let i = 0; i < LEGACY_QIYAM_RINGS; i++) {
      try {
        await Notifications.cancelScheduledNotificationAsync(`qiyam-n${night}-${i}`)
      } catch {
        // Nothing booked under that id.
      }
    }
  }

  const kinds: ReminderKind[] = ['salawat', 'adhan', 'qiyam', 'azkar']
  for (const kind of kinds) {
    // More than any of them schedules, so none is left behind after the
    // count is lowered.
    for (let i = 0; i < 32; i++) {
      try {
        await Notifications.cancelScheduledNotificationAsync(`${kind}-${i}`)
      } catch {
        // Nothing booked under that id.
      }
    }
  }
}
