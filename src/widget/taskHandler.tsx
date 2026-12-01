import React from 'react'
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { PrayerWidget } from './PrayerWidget'
import { widgetView } from './widgetData'

export const WIDGET_NAME = 'Prayer'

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
      props.renderWidget(
        <PrayerWidget view={view} width={props.widgetInfo.width} height={props.widgetInfo.height} />,
      )
      break
    }
    default:
      // Clicks open the app by deep link (OPEN_URI), handled by Android itself.
      break
  }
}
