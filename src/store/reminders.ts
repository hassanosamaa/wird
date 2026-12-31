import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ALL_TOPICS, type AyahTopic } from '@/data/themedAyahs'

export type ReminderKind = 'salawat' | 'adhan' | 'qiyam' | 'azkar'

/**
 * What a volume is kept for: any reminder, the dawn adhan on its own, the dua
 * after the adhan, the morning recitation and the ayah notifications' recitation.
 */
export type VolumeKey = ReminderKind | 'fajr' | 'dua' | 'morning' | 'ayah' | 'tawashih' | 'ibtihalat'

/** Whose adhan a voice is chosen for: the shared one («adhan»), or one prayer's own. */
export type AdhanKey = 'adhan' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

/** What a voice is chosen for: any reminder, and each prayer's adhan on its own. */
export type SoundKey = ReminderKind | AdhanKey

/** An adhan the reader added from their own phone, kept as a copy (src/services/adhanFiles.ts). */
export interface MyAdhan {
  id: string
  label: string
  /** How long it runs, so nothing else is booked over it. */
  seconds: number
  mine: true
}

export interface ReminderSetting {
  enabled: boolean
  /**
   * How many times a day, for the ones that repeat through the day.
   * Ignored by adhan, which follows the prayer times, and by qiyam, which is
   * once a night.
   */
  perDay: number
}

interface RemindersStore {
  salawat: ReminderSetting
  adhan: ReminderSetting
  qiyam: ReminderSetting
  azkar: ReminderSetting
  /**
   * Whether qiyam follows the night, or a time the reader set.
   *
   * The last third of the night is the right answer and moves with the
   * calendar, but it is not always the answer someone can act on: a person who
   * has to be at work at seven needs the alarm at half past three whatever the
   * almanac says, and an alarm that rings at a time they cannot rise is an
   * alarm they will turn off for good.
   */
  qiyamMode: 'lastThird' | 'fixed'
  /** The hour qiyam fires: the set time, and the fallback for the last third. */
  qiyamHour: number
  /** The minute, when the time is the reader's own. */
  qiyamMinute: number
  /**
   * How loud each reminder rings, as a share of the phone's alarm volume
   * (0.25–1), for qiyam, the adhkar and the salawat. The adhan always rings
   * at the loudest. Missing means: qiyam at the loudest, the others at half.
   */
  volume: Partial<Record<VolumeKey, number>>
  /**
   * How many times the qiyam alarm rings again after the first, a minute
   * apart, until it is told that the sleeper is awake.
   *
   * One ring is not an alarm. A sound that plays once at three in the morning
   * is heard inside a dream and folded into it, and the phone is quiet again
   * before anyone has decided anything. So it rings, and rings again, and the
   * only thing that stops it is the button that says so.
   */
  qiyamRepeats: number
  /**
   * How long before the adhan to give warning, in minutes. Zero is off.
   *
   * A call to prayer that arrives at the moment it begins leaves no time to
   * finish what is in hand, find somewhere to pray, or make wudu. This is the
   * nudge that makes the adhan itself something expected.
   */
  preAdhanMinutes: number
  /**
   * Whether the day's ayah arrives as a notification, and at which hour.
   *
   * Its own pair of fields rather than a fifth ReminderKind: it carries no
   * recitation, so it has no sound to choose, and giving it a kind would put an
   * empty sound picker in the settings for it.
   */
  ayahEnabled: boolean
  /** The hour, when it comes once a day. */
  ayahHour: number
  /** «آيات في يومك»: how many a day (1–5), spread through the day. */
  ayahPerDay: number
  /** Which topics they are drawn from; never empty. */
  ayahTopics: AyahTopic[]
  /**
   * Which recording each one plays, by its id in `src/sounds.ts`.
   *
   * Left empty until something is chosen, and read through `soundFor`, so a
   * name that no longer ships falls back to the first on the list rather than
   * asking the system for a file that is not there. An adhan is read through
   * `adhanFor`: a prayer without one of its own is called in the shared voice.
   */
  sound: Partial<Record<SoundKey, string>>
  /** Beside `sound`, so a choice and the adhan it names are read back together. */
  myAdhans: MyAdhan[]
  addMyAdhan: (adhan: MyAdhan) => void
  renameMyAdhan: (id: string, label: string) => void
  removeMyAdhan: (id: string) => void
  set: (kind: ReminderKind, next: Partial<ReminderSetting>) => void
  /** `undefined` puts a prayer back on the shared voice. */
  setSound: (key: SoundKey, id: string | undefined) => void
  setQiyamHour: (hour: number) => void
  setQiyamMinute: (minute: number) => void
  setQiyamMode: (mode: 'lastThird' | 'fixed') => void
  setVolume: (key: VolumeKey, share: number) => void
  setQiyamRepeats: (times: number) => void
  setPreAdhanMinutes: (minutes: number) => void
  setAyahEnabled: (on: boolean) => void
  setAyahHour: (hour: number) => void
  setAyahPerDay: (times: number) => void
  /** Adds or removes a topic, keeping at least one. */
  toggleAyahTopic: (topic: AyahTopic) => void
  /** The dawn adhan silenced on its own, the other four still calling. */
  fajrOff: boolean
  setFajrOff: (off: boolean) => void
  /** «قد قامت الصلاة» a quarter of an hour after each adhan, while the adhan is on. */
  iqama: boolean
  setIqama: (on: boolean) => void
  /** The dua as each adhan ends. Off until asked for: its recording is downloaded. */
  duaAfterAdhan: boolean
  setDuaAfterAdhan: (on: boolean) => void
  /** The next prayer and the time left to it, kept in the notification shade (Android). */
  prayerBar: boolean
  setPrayerBar: (on: boolean) => void
}

/**
 * Which reminders the reader wants, and how often.
 *
 * Only the wish is kept here. What is actually booked with the system is
 * rebuilt from it each time the app opens — see `syncReminders` — because a
 * schedule cannot be trusted to survive a reinstall, a restore, or the prayer
 * times moving a few minutes between one day and the next.
 */
export const useReminders = create<RemindersStore>()(
  persist(
    (set) => ({
      salawat: { enabled: false, perDay: 5 },
      adhan: { enabled: false, perDay: 5 },
      qiyam: { enabled: false, perDay: 1 },
      azkar: { enabled: false, perDay: 3 },
      qiyamMode: 'lastThird',
      qiyamHour: 3,
      qiyamMinute: 30,
      volume: {},
      qiyamRepeats: 5,
      preAdhanMinutes: 5,
      ayahEnabled: false,
      ayahHour: 7,
      ayahPerDay: 1,
      ayahTopics: ALL_TOPICS,
      sound: {},
      myAdhans: [],
      addMyAdhan: (adhan) => set((s) => ({ myAdhans: [...s.myAdhans, adhan] })),
      renameMyAdhan: (id, label) =>
        set((s) => ({ myAdhans: s.myAdhans.map((a) => (a.id === id ? { ...a, label } : a)) })),
      removeMyAdhan: (id) => set((s) => ({ myAdhans: s.myAdhans.filter((a) => a.id !== id) })),
      fajrOff: false,
      setFajrOff: (fajrOff) => set({ fajrOff }),
      iqama: true,
      setIqama: (iqama) => set({ iqama }),
      duaAfterAdhan: false,
      setDuaAfterAdhan: (duaAfterAdhan) => set({ duaAfterAdhan }),
      prayerBar: true,
      setPrayerBar: (prayerBar) => set({ prayerBar }),

      set: (kind, next) =>
        set((s) => ({ [kind]: { ...s[kind], ...next } }) as Partial<RemindersStore>),

      setSound: (key, id) => set((s) => ({ sound: { ...s.sound, [key]: id } })),

      setPreAdhanMinutes: (preAdhanMinutes) =>
        set({ preAdhanMinutes: Math.max(0, Math.min(60, Math.round(preAdhanMinutes))) }),

      setQiyamHour: (qiyamHour) =>
        // Wrapping rather than clamping: stepping back from midnight means
        // eleven at night, which is a time someone might well choose.
        set({ qiyamHour: ((Math.round(qiyamHour) % 24) + 24) % 24 }),

      setQiyamMinute: (qiyamMinute) =>
        set({ qiyamMinute: ((Math.round(qiyamMinute) % 60) + 60) % 60 }),

      setQiyamMode: (qiyamMode) => set({ qiyamMode }),

      setVolume: (key, share) =>
        set((s) => ({ volume: { ...s.volume, [key]: Math.max(MIN_LEVEL, Math.min(1, share)) } })),

      // Nine is the ceiling because the whole series has to stay inside the
      // range of ids `cancelAll` sweeps — see QIYAM_NIGHTS in reminders.ts.
      setQiyamRepeats: (qiyamRepeats) =>
        set({ qiyamRepeats: Math.max(0, Math.min(9, Math.round(qiyamRepeats))) }),

      setAyahEnabled: (ayahEnabled) => set({ ayahEnabled }),

      setAyahHour: (ayahHour) =>
        set({ ayahHour: ((Math.round(ayahHour) % 24) + 24) % 24 }),

      setAyahPerDay: (ayahPerDay) =>
        set({ ayahPerDay: Math.max(1, Math.min(5, Math.round(ayahPerDay))) }),

      toggleAyahTopic: (topic) =>
        set((s) => {
          const has = s.ayahTopics.includes(topic)
          if (has && s.ayahTopics.length <= 1) return {}
          const next = has ? s.ayahTopics.filter((t) => t !== topic) : [...s.ayahTopics, topic]
          // Kept in the chips' order, so the rotation does not depend on the taps.
          return { ayahTopics: ALL_TOPICS.filter((t) => next.includes(t)) }
        }),
    }),
    {
      name: 'islamic-reminders',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      /**
       * Version 0 had the salawat as a reminder of its own. It is one of the
       * adhkar now, which take turns every half hour, so whoever had either
       * switched on keeps the adhkar on.
       */
      migrate: (persisted, version) => {
        const st = (persisted ?? {}) as Partial<RemindersStore>
        if (version >= 1 || !st.salawat || !st.azkar) return st
        return {
          ...st,
          azkar: { ...st.azkar, enabled: st.azkar.enabled || st.salawat.enabled },
          salawat: { ...st.salawat, enabled: false },
        }
      },
    }
  )
)

/** The quietest a reminder can be set to ring, as a share of the alarm volume. */
export const MIN_LEVEL = 0.1

/** The level a reminder rings at (see `volume`). */
export function volumeOf(key: VolumeKey, volume: Partial<Record<VolumeKey, number>> | undefined): number {
  const v = volume?.[key]
  if (v != null) return v
  // It rang at the adhan's level before it had one of its own.
  if (key === 'dua') return volumeOf('adhan', volume)
  if (key === 'morning' || key === 'ayah' || key === 'tawashih' || key === 'ibtihalat') return 0.6
  return key === 'qiyam' || key === 'adhan' || key === 'fajr' ? 1 : 0.5
}
