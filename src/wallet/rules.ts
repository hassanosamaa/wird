import {
  DHIKR_CYCLE, DHIKR_REWARD, FAST_DAYS, FAST_POINTS, POINTS_PER_POUND,
  STREAKS, TRIVIA_LEVEL_POUNDS, type StreakId,
} from './config'
import type { Reward } from '@/store/wallet'

/**
 * The rewards, worked out from what the reader has done, with no store
 * touched: the same input gives the same rewards, each under its own key,
 * so working them out again never pays twice.
 */

const AR = (n: number | string) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

export function addDay(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export interface WalletInput {
  /** The points ledger: «done:<task>:<day>», «fajr:<day>», «dhikr:<id>:<day>», «pages:<day>». */
  ledger: Record<string, number>
  /** «سلّم العلم»: the best medal at each level, 3 for the level won. */
  triviaBest: Record<number, number>
  /** Dhikr id → what is said, for the log. */
  dhikrNames: Record<string, string>
  /** Pages a day the khatmah asks for. */
  dailyPages: number
  cursors: Record<string, string>
  today: string
}

export interface StreakState { id: StreakId; run: number; days: number; points: number; earned: number }
export interface DhikrState { id: string; name: string; total: number; cycles: number }
export interface TriviaPrizeState { level: number; pounds: number; won: boolean }

export interface WalletOutcome {
  rewards: Reward[]
  cursors: Record<string, string>
  streaks: StreakState[]
  dhikr: DhikrState[]
  trivia: TriviaPrizeState[]
  /** Mondays and Thursdays fasted, ever. */
  fasts: number
}

/** The days a streak counts, from the ledger. */
function qualifying(id: StreakId, L: Record<string, number>, dailyPages: number): Set<string> {
  const out = new Set<string>()
  const days = new Set<string>()
  for (const k of Object.keys(L)) {
    const d = k.slice(k.lastIndexOf(':') + 1)
    if (/^\d{4}-\d\d-\d\d$/.test(d)) days.add(d)
  }
  const has = (k: string) => (L[k] ?? 0) > 0
  for (const d of days) {
    let ok = false
    switch (id) {
      case 'fajr': ok = has(`fajr:${d}`) || has(`done:fajr-jamaah:${d}`); break
      case 'qiyam': ok = has(`done:qiyam:${d}`); break
      case 'rawatib': ok = has(`done:sunnah-prayers:${d}`); break
      case 'prayers': ok = has(`done:prayers:${d}`); break
      case 'wird': ok = has(`done:wird:${d}`) || (L[`pages:${d}`] ?? 0) >= Math.max(1, dailyPages); break
      case 'adhkar': ok = has(`done:morning:${d}`) && has(`done:evening:${d}`); break
      case 'after-prayer': ok = has(`done:after-prayer:${d}`); break
    }
    if (ok) out.add(d)
  }
  return out
}

export function computeWallet(input: WalletInput): WalletOutcome {
  const { ledger: L, today } = input
  const rewards: Reward[] = []
  const cursors: Record<string, string> = {}

  // ── Runs of days in a row. A reward spends its days: the next run starts after them.
  const streaks: StreakState[] = []
  for (const rule of STREAKS) {
    const days = [...qualifying(rule.id, L, input.dailyPages)].sort()
    let cursor = input.cursors[rule.id] ?? ''
    let run = 0
    let prev = ''
    let earned = 0
    for (const d of days) {
      if (d <= cursor) continue
      run = prev && d === addDay(prev, 1) ? run + 1 : 1
      prev = d
      if (run === rule.days) {
        rewards.push({
          key: `${rule.id}:${d}`,
          points: rule.points,
          reason: `${rule.title}: ${AR(rule.days)} يوم ورا بعض`,
          cat: rule.cat,
        })
        cursor = d
        cursors[rule.id] = d
        run = 0
        earned++
      }
    }
    // A run still going: it ends today, or yesterday with today not done yet.
    const alive = prev === today || prev === addDay(today, -1)
    streaks.push({ id: rule.id, run: alive ? run : 0, days: rule.days, points: rule.points, earned })
  }

  // ── Each dhikr on its own: every DHIKR_CYCLE of it.
  const totals: Record<string, number> = {}
  for (const [k, v] of Object.entries(L)) {
    if (!k.startsWith('dhikr:')) continue
    const id = k.slice(6, k.lastIndexOf(':'))
    totals[id] = (totals[id] ?? 0) + v
  }
  const dhikr: DhikrState[] = []
  for (const [id, total] of Object.entries(totals)) {
    const name = input.dhikrNames[id] ?? id
    const cycles = Math.floor(total / DHIKR_CYCLE)
    for (let n = 1; n <= cycles; n++) {
      rewards.push({ key: `dhikr:${id}:${n}`, points: DHIKR_REWARD, reason: `${AR(n * DHIKR_CYCLE)} مرة «${name}»`, cat: 'adhkar' })
    }
    dhikr.push({ id, name, total, cycles })
  }
  dhikr.sort((a, b) => b.total - a.total)

  // ── Mondays and Thursdays fasted, once a day.
  let fasts = 0
  for (const [k, v] of Object.entries(L)) {
    if (!k.startsWith('done:fasting:') || v <= 0) continue
    const d = k.slice(13)
    if (!FAST_DAYS.includes(weekdayOf(d))) continue
    fasts++
    rewards.push({ key: `fast:${d}`, points: FAST_POINTS, reason: `صيام ${weekdayOf(d) === 1 ? 'الاتنين' : 'الخميس'}`, cat: 'fasting' })
  }

  // ── «سلّم العلم»: each level won, the first time.
  const trivia: TriviaPrizeState[] = TRIVIA_LEVEL_POUNDS.map((pounds, k) => {
    const level = k + 1
    const won = (input.triviaBest[level] ?? 0) >= 3
    if (won) rewards.push({ key: `trivia-level:${level}`, points: pounds * POINTS_PER_POUND, reason: `سلّم العلم · المستوى ${AR(level)}`, cat: 'games' })
    return { level, pounds, won }
  })

  return { rewards, cursors, streaks, dhikr, trivia, fasts }
}
