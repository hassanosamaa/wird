import { fmt, toArabicNum } from './tracks'

/** «٥/١٢/٢٠٢٦». */
export function dateOf(t: number) {
  const d = new Date(t)
  return `${toArabicNum(d.getDate())}/${toArabicNum(d.getMonth() + 1)}/${toArabicNum(d.getFullYear())}`
}

/** «٣ ج», «٢٫٥ ج». */
export const pounds = (n: number) => `${fmt(n)} ج`
