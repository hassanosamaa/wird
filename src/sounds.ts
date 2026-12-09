import { Platform } from 'react-native'
import Constants from 'expo-constants'
import type { ReminderKind } from '@/store/reminders'

export interface ReminderSound {
  /**
   * The bundled file, without its extension.
   *
   * It doubles as the Android resource name, which is why these are plain
   * lowercase words: Android only accepts `[a-z][a-z0-9_]*` in `res/raw`.
   */
  id: string
  label: string
  /** Where it was recorded, where that is known. */
  place?: string
}

/**
 * The voices each reminder can be given.
 *
 * Every one of these is compiled into the app, so this list and the `sounds`
 * array under `expo-notifications` in app.json have to agree — a name here
 * that is not there plays nothing at all.
 *
 * They are built from the recordings in `sound-sources/` by the script
 * described in `assets/sounds/README.md`: cut to twenty-five seconds, levelled
 * against each other, and written out as mono PCM, which is the one format
 * both platforms will play from a notification.
 */
export const REMINDER_SOUNDS: Record<ReminderKind, ReminderSound[]> = {
  adhan: [
    { id: 'adhan_hussary', label: 'محمود خليل الحصري', place: 'القاهرة' },
    { id: 'adhan_refaat', label: 'محمد رفعت', place: 'القاهرة' },
    { id: 'adhan_afasy', label: 'مشاري راشد العفاسي', place: 'الكويت' },
    { id: 'adhan_trablsy', label: 'أحمد الطرابلسي', place: 'الكويت' },
    { id: 'adhan_haddad', label: 'أحمد الحداد' },
    { id: 'adhan_classic', label: 'أذان تقليدي' },
  ],
  qiyam: [
    { id: 'qiyam', label: 'قيام الليل' },
    { id: 'qiyam_alarm', label: 'منبّه قبل الفجر' },
  ],
  salawat: [{ id: 'salawat', label: 'الصلاة على النبي ﷺ' }],
  azkar: [{ id: 'azkar', label: 'أستغفر الله' }],
}

/** The app's Android package, where its `res/raw` lives. */
const PACKAGE = Constants.expoConfig?.android?.package ?? 'com.islamicaudio.library'

/**
 * The recordings, for the app to play itself so a muezzin can be heard
 * before he is chosen.
 *
 * They used to be bundled a second time through the packager, beside the
 * copies the notifications plugin puts in `res/raw` — every adhan twice in
 * the app, some eighteen megabytes for nothing. Now the preview plays the
 * `res/raw` copy itself, by name: the player reads `android.resource://`
 * links as Android resources. Android only, which is where the app ships;
 * elsewhere there is no preview.
 */
export const SOUND_PREVIEW: Record<string, { uri: string }> = Platform.OS === 'android'
  ? Object.fromEntries(
      Object.values(REMINDER_SOUNDS).flat().map((s) => [s.id, { uri: `android.resource://${PACKAGE}/raw/${s.id}` }]),
    )
  : {}

/**
 * The file name the system is given.
 *
 * mp3, and the whole recording. Android plays a notification sound to its
 * end, so an adhan can be an adhan rather than its first twenty-five
 * seconds — and compressed it costs less than the cut wave did. The thirty
 * second ceiling is iOS's alone; a call that runs past it falls back to the
 * system's own sound there, which is the honest trade for hearing it out on
 * the platform this ships to.
 */
export function soundFile(id: string): string {
  return id + '.mp3'
}

/** The one chosen, or the first on the list when the choice is unknown. */
export function soundFor(kind: ReminderKind, id: string | undefined): ReminderSound {
  const list = REMINDER_SOUNDS[kind]
  return list.find((sound) => sound.id === id) ?? list[0]
}
