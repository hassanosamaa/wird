import { canMarkPrayer, type PrayerState, type PrayerWindow } from '@/prayers'

export interface Ratiba {
  label: string
  rakaat: string
  note?: string
  /** The prayer whose window this sunnah lives in — an index into PRAYERS. */
  prayer: number
}

/**
 * The five confirmed sunnahs. Today's marks are kept as a field of bits, one
 * per entry, by position in this list — so nothing is ever added to the middle.
 */
export const RAWATIB: Ratiba[] = [
  { label: 'قبل صلاة الفجر', rakaat: 'ركعتان', note: 'وهي آكدها وأفضلها', prayer: 0 },
  {
    label: 'قبل صلاة الظهر',
    rakaat: 'أربع ركعات',
    note: 'تصلى بركعتين ثم ركعتين، وقيل ركعتان فقط في بعض الروايات',
    prayer: 1,
  },
  { label: 'بعد صلاة الظهر', rakaat: 'ركعتان', prayer: 1 },
  { label: 'بعد صلاة المغرب', rakaat: 'ركعتان', prayer: 3 },
  { label: 'بعد صلاة العشاء', rakaat: 'ركعتان', prayer: 4 },
]

export function countRawatib(mask: number): number {
  let n = 0
  for (let i = 0; i < RAWATIB.length; i++) if (mask & (1 << i)) n++
  return n
}

/** A sunnah stands or falls with its prayer's own window. */
export function ratibaState(
  index: number, mask: number, mins: number, windows: PrayerWindow[]
): PrayerState {
  if (mask & (1 << index)) return 'done'
  const { from, until } = windows[RAWATIB[index].prayer]
  if (from == null) return 'now'
  if (mins < from) return 'soon'
  if (until != null && mins >= until) return 'gone'
  return 'now'
}

export function canMarkRatiba(index: number, mins: number, windows: PrayerWindow[]): boolean {
  return canMarkPrayer(RAWATIB[index].prayer, mins, windows)
}

/** Which sunnahs went by unmarked once their prayer's time was over. */
export function rawatibGone(mask: number, mins: number, windows: PrayerWindow[]): Ratiba[] {
  return RAWATIB.filter((_r, i) => ratibaState(i, mask, mins, windows) === 'gone')
}
