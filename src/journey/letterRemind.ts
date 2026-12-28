import { Platform } from 'react-native'
import { ensureNotificationPermission, loadNotifications } from '@/notifications'
import type { Letter } from '@/store/journey'

const CHANNEL = 'journey'
const idOf = (letter: string) => `journey-letter-${letter}`

/** Books the word that a letter may be opened. False where the phone will not take it: the letter opens all the same. */
export async function bookLetter(l: Letter): Promise<boolean> {
  try {
    const N = loadNotifications()
    if (!N || !(await ensureNotificationPermission())) return false
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, { name: 'رسالة إلى نفسي', importance: N.AndroidImportance.DEFAULT })
    }
    await N.scheduleNotificationAsync({
      identifier: idOf(l.id),
      // Says nothing of what is in it: a notification is read by whoever holds the phone.
      content: { title: 'رسالة مستنياك', body: 'كتبتها لنفسك من فترة، وجه وقت فتحها.', sound: true, data: { route: '/journey/letter', timed: 'journey' } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: l.opensAt, channelId: Platform.OS === 'android' ? CHANNEL : undefined },
    })
    return true
  } catch { return false }
}

export async function unbookLetter(id: string) {
  await loadNotifications()?.cancelScheduledNotificationAsync(idOf(id)).catch(() => {})
}
