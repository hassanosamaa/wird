import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { useReminders, type AdhanKey, type MyAdhan, type ReminderKind, type SoundKey } from '@/store/reminders'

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

/** An adhan kept on R2 rather than in the app, downloaded when it is chosen (src/services/adhanFiles.ts). */
export interface RemoteAdhan extends ReminderSound {
  /** Its name in the `adhan/` folder on R2. */
  file: string
  /** How long it runs, so nothing else is booked over it. */
  seconds: number
  /** Has «الصلاة خير من النوم» in it, so it is offered for Fajr and no other prayer. */
  fajrOnly?: boolean
}

export const REMOTE_ADHANS: RemoteAdhan[] = [
  { id: 'adhan_fajr_kuwait', label: 'أذان الفجر', place: 'الكويت', file: 'fajr-kuwait.mp3', seconds: 210, fajrOnly: true },
  { id: 'adhan_galal', label: 'أحمد جلال يحيى', file: 'ahmad-galal.mp3', seconds: 233 },
  { id: 'adhan_majali', label: 'حمزة المجالي', file: 'hamza-majali.mp3', seconds: 175 },
  { id: 'adhan_tarek_fathy', label: 'طارق فتحي أحمد', file: 'tarek-fathy.mp3', seconds: 164 },
]

/**
 * The dua said as the adhan ends, kept beside the adhans on R2 and downloaded
 * when it is switched on. Not among them: it is never offered as a voice.
 */
export const DUA_AFTER_ADHAN: RemoteAdhan = {
  id: 'dua_after_adhan', label: 'الدعاء بعد الأذان', file: 'doaa-after-azan.mp3', seconds: 18,
}

/** The shared voice, then the prayers that can each have their own. */
export const ADHAN_KEYS: AdhanKey[] = ['adhan', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

export const isAdhanKey = (key: SoundKey): key is AdhanKey => (ADHAN_KEYS as SoundKey[]).includes(key)

/** What can be chosen for each, the reader's own first; `remote` when the installed build can play an adhan from a file. */
export function soundOptions(key: SoundKey, remote: boolean): (ReminderSound | RemoteAdhan | MyAdhan)[] {
  if (!isAdhanKey(key)) return REMINDER_SOUNDS[key]
  const far = remote ? REMOTE_ADHANS : []
  const mine = remote ? useReminders.getState().myAdhans : []
  return key === 'fajr'
    ? [...mine, ...far.filter((a) => a.fajrOnly), ...REMINDER_SOUNDS.adhan, ...far.filter((a) => !a.fajrOnly)]
    : [...mine, ...REMINDER_SOUNDS.adhan, ...far.filter((a) => !a.fajrOnly)]
}

/** The adhan a prayer is called in: its own, or the shared one until it is given one. */
export function adhanFor(
  key: AdhanKey,
  chosen: Partial<Record<SoundKey, string>>,
): ReminderSound | RemoteAdhan | MyAdhan {
  const own = soundOptions(key, true).find((a) => a.id === chosen[key])
  if (own) return own
  return key === 'adhan' ? REMINDER_SOUNDS.adhan[0] : adhanFor('adhan', chosen)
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
