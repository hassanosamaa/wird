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
  /** Build 25 on: the beads floating over other apps. */
  canFloat?(): boolean
  openFloatSettings?(): boolean
  /** `json`: `{ id, text, count, target, day, paceMs }`; `paceMs` above 0 counts by itself (build 33 on). */
  showTasbihBubble?(json: string): boolean
  /** What the bubble counted, as `{ id, count, day, held }` JSON, and the bubble away; null when none was out. */
  takeTasbihBubble?(): string | null
  /** Build 33 on: what the home screen widgets show (src/widget/homeWidgets.ts). */
  setWidgetData?(json: string): boolean
  /** `{ marks?: { day, mask }, beads?: { id, count, day } }` JSON; null when nothing was tapped. */
  takeWidgetTaps?(): string | null
  /** The launcher's «add this widget?» prompt, by the widget's name in HomeWidgets.kt. */
  pinWidget?(name: string): boolean
}

/**
 * The adhan and qiyam alarms, played to the end by a foreground service.
 * Null on iOS, on the web, and on an install built before the module existed —
 * callers fall back to ordinary notifications then.
 */
export const AdhanAlarm: AdhanAlarmNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<AdhanAlarmNative>('AdhanAlarm') : null
