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
  /** Build 26 on: the picture by email, to one address, through a mail app. */
  sendEmail?(fileUrl: string, to: string, subject: string, body: string): boolean
  /** Build 25 on: the beads floating over other apps. */
  canFloat?(): boolean
  openFloatSettings?(): boolean
  /** `json`: `{ id, text, count, target, day }`. */
  showTasbihBubble?(json: string): boolean
  /** What the bubble counted, as `{ id, count, day }` JSON, and the bubble away; null when none was out. */
  takeTasbihBubble?(): string | null
}

/**
 * The adhan and qiyam alarms, played to the end by a foreground service.
 * Null on iOS, on the web, and on an install built before the module existed —
 * callers fall back to ordinary notifications then.
 */
export const AdhanAlarm: AdhanAlarmNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<AdhanAlarmNative>('AdhanAlarm') : null
