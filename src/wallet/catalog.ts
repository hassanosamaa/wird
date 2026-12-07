/**
 * What the balance can buy, and for how much, in pounds of balance.
 *
 * Everything in Wird today stays free. A book or a section that should cost
 * something is listed here with its price, and its screen asks `useOwns(id)`
 * (or `<Paywall item>`) before opening. A purchase is kept for good.
 */
export interface ShopItem {
  id: string
  title: string
  desc: string
  /** In pounds of balance; turned into points by POINTS_PER_POUND. */
  price: number
  /** Where it opens once owned. */
  route?: string
}

export const CATALOG: ShopItem[] = []

export const itemOf = (id: string) => CATALOG.find((i) => i.id === id)
