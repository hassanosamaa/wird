import { SCIENCE_BOOKS } from '@/sciences'
import { bookItemId } from '@/store/wallet'
import { BOOK_POINTS } from './config'

/**
 * What the balance can buy, and for how much, in points.
 *
 * The books of «علوم شرعية», which Google Play sells too; the rest of Wird
 * stays free. A book or a section that should cost
 * something is listed here with its price, and its screen asks `useOwns(id)`
 * (or `<Paywall item>`) before opening. A purchase is kept for good.
 */
export interface ShopItem {
  id: string
  title: string
  desc: string
  /** In points. */
  price: number
  /** Where it opens once owned. */
  route?: string
}

export const CATALOG: ShopItem[] = SCIENCE_BOOKS.map((b) => ({
  id: bookItemId(b.id),
  title: b.title,
  desc: b.subtitle,
  price: BOOK_POINTS,
  route: `/sciences/${b.id}`,
}))

export const itemOf = (id: string) => CATALOG.find((i) => i.id === id)
