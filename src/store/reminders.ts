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
  /** The hour qiyam fires when prayer times are unavailable. */
  qiyamHour: number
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
      qiyamHour: 3,
      sound: {},

      set: (kind, next) =>
        set((s) => ({ [kind]: { ...s[kind], ...next } }) as Partial<RemindersStore>),

      setSound: (kind, id) => set((s) => ({ sound: { ...s.sound, [kind]: id } })),

      setQiyamHour: (qiyamHour) =>
        set({ qiyamHour: Math.max(0, Math.min(23, Math.round(qiyamHour))) }),
    }),
    {
      name: 'islamic-reminders',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
