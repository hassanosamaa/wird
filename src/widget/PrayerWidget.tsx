import React from 'react'
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget'
import { DARK, FONT, L, LIGHT, SCENE_BG, VEIL, type Palette } from './look'
import type { WidgetResume, WidgetView } from './widgetData'

/**
 * «رفيق المسلم» on the home screen: the next prayer, its time and how long until it,
 * the hijri date, and the last thing opened — carried on with one tap.
 *
 * It fits whatever size it is given, square or long:
 * - narrow (a small square): the prayer and its time on two lines, no date;
 * - short (one row high on a wide strip): one line for the prayer, the date
 *   gives its place to the last thing opened;
 * - roomy: everything.
 *
 * Every line is centred, so it reads the same on a phone set to Arabic and
 * one set to English — a widget's rows follow the phone's direction, not
 * the app's.
 */
export function PrayerWidget({ view, width, height }: { view: WidgetView; width: number; height: number }) {
  const narrow = width < 200
  const compact = height < 150
  const tiny = narrow && compact
  const p = view.light ? LIGHT : DARK
  const radius = narrow ? 20 : 24
  // A small square has room for the last thing opened only when it is not also short.
  const showResume = !!view.resume && !tiny
  const showHijri = !!view.hijri && !narrow && !(compact && showResume)

  const card = (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: radius,
        borderWidth: 1,
        borderColor: p.border,
        ...(view.light
          ? { backgroundColor: L.surface }
          : { backgroundGradient: VEIL }),
        paddingHorizontal: narrow ? 10 : 14,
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
          {tiny ? null : (
            <TextWidget text="الصلاة الجاية" style={{ fontSize: 11, color: p.soft, fontFamily: FONT, ...p.shade, textAlign: 'center' }} />
          )}
          {narrow ? (
            <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
              <TextWidget text={view.prayer} style={{ fontSize: tiny ? 20 : 24, color: p.gold, fontFamily: FONT, ...p.shade, textAlign: 'center' }} maxLines={1} />
              <TextWidget text={view.time} style={{ fontSize: tiny ? 15 : 17, color: p.text, fontFamily: FONT, ...p.shade, textAlign: 'center' }} maxLines={1} />
            </FlexWidget>
          ) : (
            <TextWidget
              text={`${view.prayer}  ${view.time}`}
              style={{ fontSize: compact ? 24 : 30, color: p.gold, fontFamily: FONT, ...p.shade, textAlign: 'center' }}
              maxLines={1}
            />
          )}
          <TextWidget
            text={view.remaining}
            style={{ fontSize: narrow ? 11 : 14, color: narrow ? p.soft : p.text, fontFamily: FONT, ...p.shade, textAlign: 'center' }}
            maxLines={1}
          />
          {showHijri ? (
            <TextWidget
              text={view.city ? `${view.hijri} · ${view.city}` : view.hijri}
              style={{ fontSize: 11, color: p.soft, fontFamily: FONT, ...p.shade, textAlign: 'center', marginTop: 2 }}
              maxLines={1}
            />
          ) : null}
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
          <TextWidget text="رفيق المسلم" maxLines={1} style={{ fontSize: narrow ? 18 : 24, color: p.gold, fontFamily: FONT, ...p.shade, textAlign: 'center' }} />
          <TextWidget
            text={narrow ? 'افتح التطبيق مرة وانت معاك نت' : 'افتح التطبيق مرة وانت معاك نت عشان المواقيت تظهر هنا'}
            style={{ fontSize: narrow ? 11 : 12, color: p.text, fontFamily: FONT, ...p.shade, textAlign: 'center' }}
            maxLines={narrow ? 3 : 2}
          />
        </FlexWidget>
      )}

      {/* The last thing opened — the mushaf, a recitation or a book — carried on from here. */}
      {showResume && view.resume ? (
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: compact || narrow ? 4 : 8 }}>
          <ResumeChip item={view.resume} slim={compact || narrow} p={p} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  )

  return (
    <OverlapWidget
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: radius }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'islamicaudio://' }}
      accessibilityLabel="افتح ورد"
    >
      {view.light ? null : (
        <ImageWidget image={SCENE_BG[view.scene] ?? SCENE_BG.isha} imageWidth={width} imageHeight={height} radius={radius} />
      )}
      {card}
    </OverlapWidget>
  )
}

/** One thing to carry on with: its title, and under it what it is (left out when there is no room). */
function ResumeChip({ item, slim, p }: { item: WidgetResume; slim: boolean; p: Palette }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: item.uri }}
      accessibilityLabel={`${item.sub}: ${item.title}`}
      style={{
        flex: 1,
        borderRadius: 14,
        backgroundColor: p.chipBg,
        borderWidth: 1,
        borderColor: p.chipBorder,
        paddingVertical: slim ? 3 : 6,
        paddingHorizontal: 8,
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <TextWidget
        text={`${item.icon}  ${item.title}`}
        style={{ fontSize: slim ? 11 : 13, color: p.text, fontFamily: FONT, ...p.shade, textAlign: 'center' }}
        maxLines={1}
        truncate="END"
      />
      {slim ? null : (
        <TextWidget text={item.sub} style={{ fontSize: 10, color: p.gold, fontFamily: FONT, ...p.shade, textAlign: 'center' }} maxLines={1} truncate="END" />
      )}
    </FlexWidget>
  )
}
