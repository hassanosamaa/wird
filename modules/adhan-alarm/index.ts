import { Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'

interface AdhanAlarmNative {
  schedule(id: string, at: number, sound: string, title: string, body: string): boolean
  cancelAll(): boolean
  playNow(sound: string, title: string, body: string): boolean
  stop(): boolean
  /** Builds 19 on; absent on an install built before them. */
  showPrayerBar?(entries: string): boolean
  hidePrayerBar?(): boolean
  /** Build 25 on: a picture straight to one WhatsApp chat. */
  sendToWhatsApp?(fileUrl: string, phone: string): boolean
}

/**
 * The adhan and qiyam alarms, played to the end by a foreground service.
 * Null on iOS, on the web, and on an install built before the module existed —
 * callers fall back to ordinary notifications then.
 */
export const AdhanAlarm: AdhanAlarmNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<AdhanAlarmNative>('AdhanAlarm') : null
