// ─────────────────────────────────────────────────────────────────────────────
// Buying the books of «علوم شرعية» in Google Play, through RevenueCat.
//
// Each book is one non-consumable in-app product (`entry.productId`, e.g.
// book_aqeedah, book_fiqh, book_quran, book_hadith, book_sunnah, book_tazkiya) bought once. In RevenueCat each is attached to an
// entitlement named as the book's id (aqeedah, fiqh, quran, hadith, sunnah, tazkiya). A book counts as owned while
// its entitlement is active — or, should the entitlement be missing, while
// its product is among the purchases — and the owned ids go to
// `useSciences.owned`, which opens the chapters and starts the download.
//
// The Android public SDK key comes from EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
// (an EAS environment variable). Without it, or in a build without the
// native module, buying says it is unavailable and nothing else changes.
// ─────────────────────────────────────────────────────────────────────────────

import { Alert, NativeModules, Platform } from 'react-native'
import Purchases, { PRODUCT_CATEGORY, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesStoreProduct } from 'react-native-purchases'
import { useSciences } from '@/store/sciences'
import { SCIENCE_BOOKS, type SciBookEntry } from './index'

const KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? ''

let ready = false
const products = new Map<string, PurchasesStoreProduct>()

/** The books a customer owns, by book id. */
function ownedBooks(info: CustomerInfo): string[] {
  const bought = new Set(info.nonSubscriptionTransactions.map((t) => t.productIdentifier))
  return SCIENCE_BOOKS
    .filter((b) => info.entitlements.active[b.id] != null || bought.has(b.productId))
    .map((b) => b.id)
}

function apply(info: CustomerInfo) {
  useSciences.getState().setOwned(ownedBooks(info))
}

/** Called once when the app opens: connects to Google Play and reads what is owned. */
export function initPurchases() {
  if (ready || Platform.OS !== 'android' || !KEY) return
  // 1.0.0 builds have no billing module: an update reaching one leaves buying off.
  if (!NativeModules.RNPurchases) return
  try {
    Purchases.configure({ apiKey: KEY })
    ready = true
    Purchases.addCustomerInfoUpdateListener(apply)
    Purchases.getCustomerInfo().then(apply, () => {})
  } catch {
    // A build without the native module: the books stay as they are.
  }
}

/** The book's price as the store shows it — «٤٩٫٩٩ ج.م.» — or null until known. */
export async function bookPrice(entry: SciBookEntry): Promise<string | null> {
  const p = await product(entry)
  return p?.priceString ?? null
}

async function product(entry: SciBookEntry): Promise<PurchasesStoreProduct | null> {
  if (!ready) return null
  const hit = products.get(entry.productId)
  if (hit) return hit
  try {
    const [p] = await Purchases.getProducts([entry.productId], PRODUCT_CATEGORY.NON_SUBSCRIPTION)
    if (p) products.set(entry.productId, p)
    return p ?? null
  } catch {
    return null
  }
}

function unavailable() {
  Alert.alert('الشراء مش متاح دلوقتي', 'اتأكد إن التطبيق متحدّث من متجر Google Play وإنك متصل بالنت، وجرّب تاني.')
}

/** Buys the whole book. True when it is now owned. */
export async function buyBook(entry: SciBookEntry): Promise<boolean> {
  const p = await product(entry)
  if (!p) {
    unavailable()
    return false
  }
  try {
    const { customerInfo } = await Purchases.purchaseStoreProduct(p)
    apply(customerInfo)
    return ownedBooks(customerInfo).includes(entry.id)
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean }
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false
    if (err.code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
      await restorePurchases(true)
      return useSciences.getState().owned.includes(entry.id)
    }
    if (err.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      Alert.alert('الدفع لسه بيتراجع', 'أول ما Google Play يأكد الدفع، الكتاب هيتفتح لوحده.')
      return false
    }
    Alert.alert('الشراء ماكملش', 'حصلت مشكلة أثناء الشراء، ومفيش فلوس اتخصمت. جرّب تاني.')
    return false
  }
}

/** Reads back what this Google account bought before — a new phone, the app reinstalled. */
export async function restorePurchases(quiet = false): Promise<void> {
  if (!ready) {
    if (!quiet) unavailable()
    return
  }
  try {
    const info = await Purchases.restorePurchases()
    apply(info)
    if (!quiet) {
      const n = ownedBooks(info).length
      Alert.alert('استعادة الشراء', n ? 'رجّعنا الكتب اللي اشتريتها قبل كده.' : 'مالقيناش كتب اتشرت بحساب Google ده.')
    }
  } catch (e) {
    if (quiet) return
    // The store's own reason, in small at the end, so a failure can be traced.
    const err = e as { code?: string; message?: string; underlyingErrorMessage?: string }
    const why = [err.code, err.underlyingErrorMessage || err.message].filter(Boolean).join(' · ')
    const text = err.code === PURCHASES_ERROR_CODE.NETWORK_ERROR || err.code === PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR
      ? 'مقدرناش نوصل لمتجر Google Play. اتأكد من النت وجرّب تاني.'
      : 'المتجر مارجّعش الكتب دلوقتي. جرّب تاني بعد شوية، ولو فضلت المشكلة ابعتلنا السطر اللي تحت.'
    Alert.alert('استعادة الشراء', why ? `${text}\n\n${why}` : text)
  }
}
