import React from 'react'
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { PrayerTimesWidget } from './PrayerTimesWidget'
import { PrayerWidget } from './PrayerWidget'
import { widgetView, type WidgetView } from './widgetData'

export const WIDGET_NAME = 'Prayer'
/** The five prayers, opening wide or tall; the same widget underneath. In builds from 33 on. */
export const TIMES_WIDE = 'PrayerTimesWide'
export const TIMES_TALL = 'PrayerTimesTall'
export const WIDGET_NAMES = [WIDGET_NAME, TIMES_WIDE, TIMES_TALL]

export function drawWidget(name: string, view: WidgetView, size: { width: number; height: number }) {
  return name === WIDGET_NAME
    ? <PrayerWidget view={view} width={size.width} height={size.height} />
    : <PrayerTimesWidget view={view} width={size.width} height={size.height} />
}

/**
 * Runs with the app closed: Android asks for the widget when it is added,
 * resized, and every half hour (updatePeriodMillis in app.json). It reads
 * what the app last saved and draws from it — no connection needed.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const view = await widgetView()
      props.renderWidget(drawWidget(props.widgetInfo.widgetName, view, props.widgetInfo))
      break
    }
    default:
      // Clicks open the app by deep link (OPEN_URI), handled by Android itself.
      break
  }
}
