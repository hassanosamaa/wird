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
    { id: 'adhan_makkah', label: 'محمد رمضان سعد', place: 'الحرم المكي' },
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

/**
 * The recordings, bundled the ordinary way so the app can play them itself.
 *
 * The copies handed to the system are not ours to reach: they are put into
 * `res/raw` and the iOS bundle when the app is built, where there is no
 * dependable path back to them, and inside Expo Go they are not there at
 * all. These are the same files bundled again through the packager, so a
 * muezzin can be heard before he is chosen.
 *
 * Written out by `npm run build:sounds` beside the wave files. The requires
 * are spelt out one by one because the bundler resolves them when it builds,
 * and cannot follow a path put together while the app is running.
 */
export const SOUND_PREVIEW: Record<string, number> = {
  adhan_hussary: require('../assets/sounds/adhan_hussary.mp3'),
  adhan_refaat: require('../assets/sounds/adhan_refaat.mp3'),
  adhan_makkah: require('../assets/sounds/adhan_makkah.mp3'),
  adhan_afasy: require('../assets/sounds/adhan_afasy.mp3'),
  adhan_trablsy: require('../assets/sounds/adhan_trablsy.mp3'),
  adhan_haddad: require('../assets/sounds/adhan_haddad.mp3'),
  adhan_classic: require('../assets/sounds/adhan_classic.mp3'),
  qiyam: require('../assets/sounds/qiyam.mp3'),
  qiyam_alarm: require('../assets/sounds/qiyam_alarm.mp3'),
  salawat: require('../assets/sounds/salawat.mp3'),
  azkar: require('../assets/sounds/azkar.mp3'),
}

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
