import { Platform } from 'react-native'

const WIRD_ID = 'daily-wird'

/**
 * Local reminders only — nothing is sent from a server, so no push token or
 * network round trip is involved.
 *
 * expo-notifications is loaded on demand rather than imported at the top of
 * the file. Since SDK 53 its native module is absent from Expo Go, and the
 * import alone throws there ("Cannot find native module …"), which would take
 * the whole app down on startup instead of disabling one setting. Everything
 * here therefore resolves the module lazily and reports unavailability.
 */

type NotificationsModule = typeof import('expo-notifications')

let cached: NotificationsModule | null = null
let unavailable = false

function load(): NotificationsModule | null {
  if (cached) return cached
  if (unavailable) return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as NotificationsModule
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        // Heard even with the app open. The adhan going off silently because
        // someone happened to be reading at the time would be the one moment
        // it most needed to be heard.
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    })
    cached = mod
    return mod
  } catch {
    unavailable = true
    return null
  }
}

/** The module itself, for the reminder scheduler to book against. */
export function loadNotifications(): NotificationsModule | null {
  return load()
}

/**
 * Whether reminders can work in this build at all. False in Expo Go, where
 * scheduling needs a development build.
 */
export function areRemindersSupported(): boolean {
  return load() != null
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const Notifications = load()
  if (!Notifications) return false
  try {
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) return true
    if (!current.canAskAgain) return false
    const asked = await Notifications.requestPermissionsAsync()
    return asked.granted
  } catch {
    return false
  }
}

/**
 * Whether the system will let an alarm ring at the minute it was set for.
 *
 * Android 12 brought in a separate permission for alarms that are not allowed
 * to slip, and from Android 14 it is denied to a newly installed app until it
 * is asked for. Without it a notification still arrives, but at a time the
 * battery saver finds convenient — which, at three in the morning, is the
 * worst possible hour to be flexible about.
 *
 * Null means the question does not arise here: iOS, or a build made before
 * the permission was declared.
 */
export async function exactAlarmsAllowed(): Promise<boolean | null> {
  const Notifications = load()
  if (!Notifications || Platform.OS !== 'android') return null
  try {
    const current = await Notifications.getExactAlarmPermissionsAsync()
    // Denied with no way to ask is a build without the declaration; there is
    // nothing the reader could do about it, so there is nothing to tell them.
    if (!current.granted && !current.canAskAgain) return null
    return current.granted
  } catch {
    return null
  }
}

/**
 * Opens the system screen where that permission is given, and settles when
 * the reader comes back. Rejects on a build that has not declared it, which
 * is why every call is wrapped.
 */
export async function askForExactAlarms(): Promise<boolean> {
  const Notifications = load()
  if (!Notifications || Platform.OS !== 'android') return true
  try {
    const asked = await Notifications.requestExactAlarmPermissionsAsync()
    return asked.granted
  } catch {
    return false
  }
}

/**
 * Replaces any existing wird reminder with one that fires daily at the given
 * local time. Rescheduling rather than adding avoids stacking duplicates each
 * time the user edits the time.
 */
export async function scheduleWirdReminder(
  hour: number,
  minute: number,
  pages: number,
  /** What the wird is, said in words — "جزء", "حزب" — when it is not a page count. */
  amount?: string
): Promise<boolean> {
  const Notifications = load()
  if (!Notifications) return false

  const allowed = await ensureNotificationPermission()
  if (!allowed) return false

  try {
    await cancelWirdReminder()

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(WIRD_ID, {
        name: 'ورد القرآن',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: null,
        vibrationPattern: [0, 120],
      })
    }

    await Notifications.scheduleNotificationAsync({
      identifier: WIRD_ID,
      content: {
        title: 'ورد اليوم',
        body: 'وردك اليوم ' + (amount ?? pages + ' صفحات') + '. اقرأ ما تيسّر.',
        // A reading reminder should not startle; the banner is enough.
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? WIRD_ID : undefined,
      },
    })
    return true
  } catch {
    return false
  }
}

export async function cancelWirdReminder(): Promise<void> {
  const Notifications = load()
  if (!Notifications) return
  try {
    await Notifications.cancelScheduledNotificationAsync(WIRD_ID)
  } catch {
    // Nothing scheduled under that id yet.
  }
}
