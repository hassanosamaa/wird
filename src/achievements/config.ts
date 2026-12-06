/**
 * Everything about the medals that is a number someone may want to change:
 * what each tier is worth, how points turn into pounds, and the guards on it.
 *
 * Kept apart from the medals themselves so the economy can be tuned in one
 * place. A change here moves medals won from now on; medals already won keep
 * the points and the value they were won with.
 */

/** Points for each tier: bronze, silver, gold, elite. Past elite, each new level is worth the last. */
export const TIER_POINTS = [10, 20, 30, 50] as const

/** Points that make one Egyptian pound when a medal is given up for charity. */
export const POINTS_PER_POUND = 10

/**
 * The most a phone can give up in a calendar month, in pounds.
 *
 * Everything is kept on the phone and there is no account behind it, so this
 * is the guard that keeps one phone from asking for more than is fair.
 */
export const MONTHLY_CAP_POUNDS = 50

/**
 * The most of any one dhikr a day counts toward its medals. The beads can be
 * tapped as fast as a thumb moves; the medals are for remembering, so a day
 * adds at most this much to each one.
 */
export const DHIKR_DAY_CAP = 1000

/** The same for all the beads together, toward the medal of the whole tasbih. */
export const BEADS_DAY_CAP = 3000

/** Where the proof of a donation is sent. */
export const DONATION_WHATSAPP = '201213711660'
/** The address for those who would rather not share their number. Empty hides the email button. */
export const DONATION_EMAIL = 'almsryh877@gmail.com'

/**
 * Game level medals — bronze, silver, gold — by the step of ten a level is in
 * within its gate: more for the levels against the clock. Small, because
 * there are two hundred and ten levels of them.
 */
export const LEVEL_POINTS = [
  [1, 2, 3],
  [2, 3, 5],
  [3, 5, 8],
] as const

/** The points a level's three medals carry. Gates are thirty levels, in steps of ten (see games/road). */
export const levelPoints = (level: number): readonly number[] => LEVEL_POINTS[Math.min(2, Math.floor(((level - 1) % 30) / 10))]
