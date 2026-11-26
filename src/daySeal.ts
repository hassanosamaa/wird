import { ratioOf } from '@/stats'
import type { DayLog } from '@/store/daily'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Yesterday's date, in the log's own key format. */
export function yesterdayKey(date: Date = new Date()): string {
  const d = new Date(date)
  d.setDate(d.getDate() - 1)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export type SealTone = 'up' | 'down' | 'same' | 'first'

export interface SealResult {
  tone: SealTone
  title: string
  sub: string
}

/** A one-point gap reads as "the same" rather than as a win or a loss —
 *  nobody keeps a wird to the exact percentage point. */
const SAME_WITHIN = 0.01

/**
 * Today's share against yesterday's own — the whole of what "ختم يومي"
 * says. Nothing here is written anywhere; it only reads back what the log
 * already has.
 */
export function compare(todayRatio: number, yesterday: DayLog | undefined): SealResult {
  const tP = Math.round(todayRatio * 100)

  if (!yesterday || yesterday.asked.length === 0) {
    return {
      tone: 'first',
      title: `${toArabicNum(tP)}٪ اليوم`,
      sub: 'أول يوم يُكتب — وكل يوم بعده يُقاس عليه.',
    }
  }

  const yRatio = ratioOf(yesterday)
  const yP = Math.round(yRatio * 100)
  const diff = todayRatio - yRatio

  if (Math.abs(diff) <= SAME_WITHIN) {
    return {
      tone: 'same',
      title: `${toArabicNum(tP)}٪ اليوم`,
      sub: `زي إمبارح بالظبط (${toArabicNum(yP)}٪) — ثابت على القدّ ده.`,
    }
  }
  if (diff > 0) {
    return {
      tone: 'up',
      title: `${toArabicNum(tP)}٪ اليوم`,
      sub: `تخطّيت نسبة إمبارح (${toArabicNum(yP)}٪) — استمر كده.`,
    }
  }
  return {
    tone: 'down',
    title: `${toArabicNum(tP)}٪ اليوم`,
    sub: `إمبارح كان أحسن (${toArabicNum(yP)}٪) — شدّ حيلك، لسه الوقت فاضل.`,
  }
}
