import type { IconName } from '@/components/Icons'

/**
 * Every number of the wallet, in one place.
 *
 * The balance lives on the phone and is spent inside Wird only: it is not
 * money, it cannot be withdrawn, and nothing here talks to a server. A change
 * here moves rewards earned from now on; those already in the log keep what
 * they were worth.
 */

/** How many points make one pound of balance. */
export const POINTS_PER_POUND = 5

/** Every this many of one dhikr on the beads, counted per dhikr, earns DHIKR_REWARD. */
export const DHIKR_CYCLE = 5000
export const DHIKR_REWARD = 5

/** A run of days in a row, and what it is worth once complete. Runs repeat; no day is in two of them. */
export interface StreakRule {
  id: StreakId
  title: string
  /** The line under the title on the wallet's page. */
  how: string
  days: number
  points: number
  cat: WalletCat
}

export type StreakId = 'fajr' | 'qiyam' | 'rawatib' | 'prayers' | 'wird' | 'adhkar' | 'after-prayer'

export const STREAKS: StreakRule[] = [
  { id: 'fajr', title: 'الفجر', how: 'صلّي الفجر ٧ أيام ورا بعض', days: 7, points: 25, cat: 'prayer' },
  { id: 'qiyam', title: 'قيام الليل', how: 'قوم الليل ٧ أيام ورا بعض', days: 7, points: 25, cat: 'prayer' },
  { id: 'rawatib', title: 'السنن الرواتب', how: 'صلّي الرواتب ٧ أيام ورا بعض', days: 7, points: 25, cat: 'prayer' },
  { id: 'prayers', title: 'الصلوات الخمس', how: 'الخمس صلوات كاملة ٣٠ يوم ورا بعض', days: 30, points: 150, cat: 'prayer' },
  { id: 'wird', title: 'الورد اليومي', how: 'خلّص ورد الختمة ٧ أيام ورا بعض', days: 7, points: 25, cat: 'quran' },
  { id: 'adhkar', title: 'أذكار الصباح والمساء', how: 'الاتنين مع بعض ٧ أيام ورا بعض', days: 7, points: 25, cat: 'adhkar' },
  { id: 'after-prayer', title: 'أذكار بعد الصلاة', how: 'بعد الخمس صلوات كل يوم، ٧ أيام ورا بعض', days: 7, points: 25, cat: 'adhkar' },
]

/** Each Monday or Thursday fasted. */
export const FAST_POINTS = 10
/** The days it counts on: Monday and Thursday (Date.getDay()). */
export const FAST_DAYS = [1, 4]

/**
 * «سلّم العلم»: each level won — its gold medal, all fifteen answered — is
 * worth these pounds, level 1 first. Once each, the first time it is won.
 */
export const TRIVIA_LEVEL_POUNDS = [5, 7, 10, 15, 20]

export type WalletCat = 'adhkar' | 'prayer' | 'quran' | 'fasting' | 'games' | 'medals'

export const CAT_LABEL: Record<WalletCat, string> = {
  adhkar: 'الأذكار',
  prayer: 'الصلاة',
  quran: 'القرآن',
  fasting: 'الصيام',
  games: 'الألعاب',
  medals: 'أوسمة سابقة',
}

export const CAT_ICON: Record<WalletCat, IconName> = {
  adhkar: 'beads',
  prayer: 'mosque',
  quran: 'read',
  fasting: 'fast',
  games: 'medal',
  medals: 'trophy',
}
