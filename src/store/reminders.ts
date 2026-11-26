import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type ReminderKind = 'salawat' | 'adhan' | 'qiyam' | 'azkar'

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
  ayahHour: number
  /**
   * Which recording each one plays, by its id in `src/sounds.ts`.
   *
   * Left empty until something is chosen, and read through `soundFor`, so a
   * name that no longer ships falls back to the first on the list rather than
   * asking the system for a file that is not there.
   */
  sound: Partial<Record<ReminderKind, string>>
  set: (kind: ReminderKind, next: Partial<ReminderSetting>) => void
  setSound: (kind: ReminderKind, id: string) => void
  setQiyamHour: (hour: number) => void
  setQiyamMinute: (minute: number) => void
  setQiyamMode: (mode: 'lastThird' | 'fixed') => void
  setQiyamRepeats: (times: number) => void
  setPreAdhanMinutes: (minutes: number) => void
  setAyahEnabled: (on: boolean) => void
  setAyahHour: (hour: number) => void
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
      qiyamRepeats: 5,
      preAdhanMinutes: 5,
      ayahEnabled: false,
      ayahHour: 7,
      sound: {},

      set: (kind, next) =>
        set((s) => ({ [kind]: { ...s[kind], ...next } }) as Partial<RemindersStore>),

      setSound: (kind, id) => set((s) => ({ sound: { ...s.sound, [kind]: id } })),

      setPreAdhanMinutes: (preAdhanMinutes) =>
        set({ preAdhanMinutes: Math.max(0, Math.min(60, Math.round(preAdhanMinutes))) }),

      setQiyamHour: (qiyamHour) =>
        // Wrapping rather than clamping: stepping back from midnight means
        // eleven at night, which is a time someone might well choose.
        set({ qiyamHour: ((Math.round(qiyamHour) % 24) + 24) % 24 }),

      setQiyamMinute: (qiyamMinute) =>
        set({ qiyamMinute: ((Math.round(qiyamMinute) % 60) + 60) % 60 }),

      setQiyamMode: (qiyamMode) => set({ qiyamMode }),

      // Nine is the ceiling because the whole series has to stay inside the
      // range of ids `cancelAll` sweeps — see QIYAM_NIGHTS in reminders.ts.
      setQiyamRepeats: (qiyamRepeats) =>
        set({ qiyamRepeats: Math.max(0, Math.min(9, Math.round(qiyamRepeats))) }),

      setAyahEnabled: (ayahEnabled) => set({ ayahEnabled }),

      setAyahHour: (ayahHour) =>
        set({ ayahHour: ((Math.round(ayahHour) % 24) + 24) % 24 }),
    }),
    {
      name: 'islamic-reminders',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
