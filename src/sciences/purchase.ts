import { Alert } from 'react-native'
import type { SciBookEntry } from './index'

/**
 * Buying a book of «علوم شرعية» in Google Play.
 *
 * Not wired yet: RevenueCat needs a native build, so for now both actions
 * only say so. When it is in, `buyBook` buys `entry.productId` and
 * `restorePurchases` reads the owned products back; both then hand the
 * owned book ids to `useSciences.getState().setOwned`.
 */
export async function buyBook(entry: SciBookEntry): Promise<boolean> {
  Alert.alert('قريبًا', `شراء «${entry.title}» من متجر Google Play هيتفعّل في التحديث الجاي.`)
  return false
}

export async function restorePurchases(): Promise<void> {
  Alert.alert('استعادة الشراء', 'هتتفعّل مع الشراء من متجر Google Play في التحديث الجاي.')
}
