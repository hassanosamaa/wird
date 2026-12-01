import React from 'react'
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget'
import type { WidgetView } from './widgetData'

/**
 * The picture behind the card: the home page's picture for this hour of the
 * day, cut to the widget's shape (assets/widget), turning with the prayers.
 */
const SCENE_BG: Record<WidgetView['scene'], number> = {
  fajr: require('../../assets/widget/fajr.jpg'),
  sunrise: require('../../assets/widget/sunrise.jpg'),
  dhuhr: require('../../assets/widget/dhuhr.jpg'),
  asr: require('../../assets/widget/asr.jpg'),
  maghrib: require('../../assets/widget/maghrib.jpg'),
  isha: require('../../assets/widget/isha.jpg'),
}

const GOLD = '#E8C46E'
const WHITE = '#FFFFFF'
const SOFT = 'rgba(255, 255, 255, 0.72)'
/** The widget's own font, bundled into the app by the widget plugin (see app.json). */
const FONT = 'IBMPlexSansArabic-SemiBold'

/**
 * «ورد» on the home screen: the next prayer, its time and how long until it,
 * the hijri date, and the last thing heard or read.
 *
 * Every line is centred, so it reads the same on a phone set to Arabic and
 * one set to English — a widget's rows follow the phone's direction, not
 * the app's.
 */
export function PrayerWidget({ view, width, height }: { view: WidgetView; width: number; height: number }) {
  const compact = height < 150
  return (
    <OverlapWidget
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24 }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'islamicaudio://prayer' }}
      accessibilityLabel="مواقيت الصلاة"
    >
      <ImageWidget image={SCENE_BG[view.scene] ?? SCENE_BG.isha} imageWidth={width} imageHeight={height} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: 'rgba(232, 196, 110, 0.45)',
          backgroundGradient: { from: 'rgba(10, 9, 7, 0.35)', to: 'rgba(10, 9, 7, 0.82)', orientation: 'TOP_BOTTOM' },
          paddingHorizontal: 14,
          paddingVertical: compact ? 8 : 12,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/*
          Each group in a FlexWidget, never an empty-tag fragment: the widget library
          walks the tree calling each element's type, and a fragment's type is
          not a function — the whole render threw and the widget stayed blank.
        */}
        {view.ready ? (
          <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
            <TextWidget text="الصلاة الجاية" style={{ fontSize: 11, color: SOFT, fontFamily: FONT, textAlign: 'center' }} />
            <TextWidget
              text={`${view.prayer}  ${view.time}`}
              style={{ fontSize: compact ? 24 : 30, color: GOLD, fontFamily: FONT, textAlign: 'center' }}
              maxLines={1}
            />
            <TextWidget text={view.remaining} style={{ fontSize: 14, color: WHITE, fontFamily: FONT, textAlign: 'center' }} />
            {view.hijri ? (
              <TextWidget
                text={view.city ? `${view.hijri} · ${view.city}` : view.hijri}
                style={{ fontSize: 11, color: SOFT, fontFamily: FONT, textAlign: 'center', marginTop: 2 }}
                maxLines={1}
              />
            ) : null}
          </FlexWidget>
        ) : (
          <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
            <TextWidget text="ورد" style={{ fontSize: 26, color: GOLD, fontFamily: FONT, textAlign: 'center' }} />
            <TextWidget
              text="افتح التطبيق مرة وانت معاك نت عشان المواقيت تظهر هنا"
              style={{ fontSize: 12, color: WHITE, fontFamily: FONT, textAlign: 'center' }}
              maxLines={2}
            />
          </FlexWidget>
        )}

        {/* The last recitation or page, opened straight from here. */}
        {view.resume && !compact ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: view.resume.uri }}
            accessibilityLabel={view.resume.sub}
            style={{
              marginTop: 8,
              width: 'match_parent',
              borderRadius: 14,
              backgroundColor: 'rgba(232, 196, 110, 0.16)',
              borderWidth: 1,
              borderColor: 'rgba(232, 196, 110, 0.35)',
              paddingVertical: 6,
              paddingHorizontal: 10,
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <TextWidget
              text={`${view.resume.icon === 'listen' ? '🎧' : '📖'}  ${view.resume.title}`}
              style={{ fontSize: 13, color: WHITE, fontFamily: FONT, textAlign: 'center' }}
              maxLines={1}
              truncate="END"
            />
            <TextWidget text={view.resume.sub} style={{ fontSize: 10, color: GOLD, fontFamily: FONT, textAlign: 'center' }} maxLines={1} truncate="END" />
          </FlexWidget>
        ) : null}
      </FlexWidget>
    </OverlapWidget>
  )
}
