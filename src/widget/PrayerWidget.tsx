import React from 'react'
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ColorProp } from 'react-native-android-widget'
import { lightTheme } from '@/theme/tokens'
import type { WidgetResume, WidgetView } from './widgetData'

/**
 * The picture behind the card in the dark look: the home page's picture for
 * this hour of the day, cut to the widget's shape (assets/widget), turning
 * with the prayers.
 */
const SCENE_BG: Record<WidgetView['scene'], number> = {
  fajr: require('../../assets/widget/fajr.jpg'),
  sunrise: require('../../assets/widget/sunrise.jpg'),
  dhuhr: require('../../assets/widget/dhuhr.jpg'),
  asr: require('../../assets/widget/asr.jpg'),
  maghrib: require('../../assets/widget/maghrib.jpg'),
  isha: require('../../assets/widget/isha.jpg'),
}

/** The widget's own font, bundled into the app by the widget plugin (see app.json). */
const FONT = 'IBMPlexSansArabic-SemiBold'

interface Palette {
  /** The prayer and the accents. */
  gold: ColorProp
  /** The main lines. */
  text: ColorProp
  /** The small print. */
  soft: ColorProp
  border: ColorProp
  chipBg: ColorProp
  chipBorder: ColorProp
}

/** Over the night picture: light gold and white. */
const DARK: Palette = {
  gold: '#E8C46E',
  text: '#FFFFFF',
  soft: 'rgba(255, 255, 255, 0.72)',
  border: 'rgba(232, 196, 110, 0.45)',
  chipBg: 'rgba(232, 196, 110, 0.16)',
  chipBorder: 'rgba(232, 196, 110, 0.35)',
}

/** The white card: the app's light gold and near-black, straight from Nova's light theme. */
const L = lightTheme.colors as unknown as Record<keyof typeof lightTheme.colors, ColorProp>
const LIGHT: Palette = {
  gold: L.primary,
  text: L.textPrimary,
  soft: L.textSecondary,
  border: L.borderStrong,
  chipBg: L.surface2,
  chipBorder: L.border,
}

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
          : { backgroundGradient: { from: 'rgba(10, 9, 7, 0.35)', to: 'rgba(10, 9, 7, 0.82)', orientation: 'TOP_BOTTOM' as const } }),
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
            <TextWidget text="الصلاة الجاية" style={{ fontSize: 11, color: p.soft, fontFamily: FONT, textAlign: 'center' }} />
          )}
          {narrow ? (
            <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
              <TextWidget text={view.prayer} style={{ fontSize: tiny ? 20 : 24, color: p.gold, fontFamily: FONT, textAlign: 'center' }} maxLines={1} />
              <TextWidget text={view.time} style={{ fontSize: tiny ? 15 : 17, color: p.text, fontFamily: FONT, textAlign: 'center' }} maxLines={1} />
            </FlexWidget>
          ) : (
            <TextWidget
              text={`${view.prayer}  ${view.time}`}
              style={{ fontSize: compact ? 24 : 30, color: p.gold, fontFamily: FONT, textAlign: 'center' }}
              maxLines={1}
            />
          )}
          <TextWidget
            text={view.remaining}
            style={{ fontSize: narrow ? 11 : 14, color: narrow ? p.soft : p.text, fontFamily: FONT, textAlign: 'center' }}
            maxLines={1}
          />
          {showHijri ? (
            <TextWidget
              text={view.city ? `${view.hijri} · ${view.city}` : view.hijri}
              style={{ fontSize: 11, color: p.soft, fontFamily: FONT, textAlign: 'center', marginTop: 2 }}
              maxLines={1}
            />
          ) : null}
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
          <TextWidget text="رفيق المسلم" maxLines={1} style={{ fontSize: narrow ? 18 : 24, color: p.gold, fontFamily: FONT, textAlign: 'center' }} />
          <TextWidget
            text={narrow ? 'افتح التطبيق مرة وانت معاك نت' : 'افتح التطبيق مرة وانت معاك نت عشان المواقيت تظهر هنا'}
            style={{ fontSize: narrow ? 11 : 12, color: p.text, fontFamily: FONT, textAlign: 'center' }}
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
        style={{ fontSize: slim ? 11 : 13, color: p.text, fontFamily: FONT, textAlign: 'center' }}
        maxLines={1}
        truncate="END"
      />
      {slim ? null : (
        <TextWidget text={item.sub} style={{ fontSize: 10, color: p.gold, fontFamily: FONT, textAlign: 'center' }} maxLines={1} truncate="END" />
      )}
    </FlexWidget>
  )
}
