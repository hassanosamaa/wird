import React from 'react'
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget'
import { DARK, FONT, L, LIGHT, SCENE_BG, SCENE_RATIO, type Palette } from './look'
import type { WidgetPrayer, WidgetView } from './widgetData'

const EDGE = 10

/**
 * The day's five prayers with the next one marked: side by side on a wide
 * widget, one under the other on a tall one. Two entries in the launcher's
 * list open at each shape (app.json), and either turns into the other when it
 * is resized, on the home screen or the lock screen.
 *
 * No «بعد ساعة» here, unlike the one-prayer widget: the system redraws a
 * widget every half hour at best, and a stale count beside exact times would
 * make both look wrong.
 *
 * Nothing leans on a row's direction, which on a widget is not the app's to
 * set: every cell spans the whole width and is held in its place by padding,
 * so Fajr is the rightmost whatever language the phone is in.
 */
export function PrayerTimesWidget({ view, width, height }: { view: WidgetView; width: number; height: number }) {
  const p = view.light ? LIGHT : DARK
  const wide = width >= height * 1.15
  const radius = 22
  const pictureWidth = Math.max(width, Math.ceil(height * SCENE_RATIO))
  const pictureHeight = Math.max(height, Math.ceil(width / SCENE_RATIO))

  return (
    <OverlapWidget
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: radius, overflow: 'hidden' }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'islamicaudio://prayer' }}
      accessibilityLabel="افتح مواقيت الصلاة"
    >
      {view.light ? null : (
        <ImageWidget
          image={SCENE_BG[view.scene] ?? SCENE_BG.isha}
          imageWidth={pictureWidth}
          imageHeight={pictureHeight}
          resizeMode="cover"
          style={{ width: 'match_parent', height: 'match_parent' }}
        />
      )}
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          borderRadius: radius,
          borderWidth: 1,
          borderColor: p.border,
          ...(view.light
            ? { backgroundColor: L.surface }
            : { backgroundGradient: { from: 'rgba(10, 9, 7, 0.55)', to: 'rgba(10, 9, 7, 0.85)', orientation: 'TOP_BOTTOM' as const } }),
          paddingHorizontal: EDGE - 1,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!view.ready ? <Empty p={p} /> : wide
          ? <Wide view={view} p={p} width={width - EDGE * 2} height={height} />
          : <Tall view={view} p={p} height={height} />}
      </FlexWidget>
    </OverlapWidget>
  )
}

function Empty({ p }: { p: Palette }) {
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
      <TextWidget text="رفيق المسلم" maxLines={1} style={{ fontSize: 18, color: p.gold, fontFamily: FONT, textAlign: 'center' }} />
      <TextWidget
        text="افتح التطبيق مرة وانت معاك نت"
        maxLines={2}
        style={{ fontSize: 12, color: p.text, fontFamily: FONT, textAlign: 'center' }}
      />
    </FlexWidget>
  )
}

/** The date and the place, on one line. */
const dateLine = (view: WidgetView) => [view.hijri, view.city].filter(Boolean).join(' · ')

/*
 * The type here keeps its size when the phone's font is enlarged: five
 * columns, or five rows, have a fixed room each, and letters grown past it
 * would be cut. A bigger widget gives bigger type instead.
 */

function Wide({ view, p, width, height }: { view: WidgetView; p: Palette; width: number; height: number }) {
  const cell = width / view.prayers.length
  // One row of the home screen has room for the times and nothing over them.
  const head = height >= 104
  const big = cell >= 60 && height >= 120
  const cellHeight = Math.min(big ? 76 : 60, height - (head ? 44 : 12))
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
      {head ? (
        <TextWidget
          text={dateLine(view)}
          maxLines={1}
          truncate="END"
          allowFontScaling={false}
          style={{ fontSize: big ? 13 : 12, color: p.soft, fontFamily: FONT, textAlign: 'center', width: 'match_parent', marginBottom: 8 }}
        />
      ) : null}
      <OverlapWidget style={{ width: 'match_parent', height: cellHeight }}>
        {view.prayers.map((x, i) => (
          <FlexWidget
            key={x.label}
            style={{
              width: 'match_parent',
              height: 'match_parent',
              // From the right: the first prayer has the least on its right side.
              paddingRight: cell * i + 2,
              paddingLeft: cell * (view.prayers.length - 1 - i) + 2,
            }}
          >
            <FlexWidget
              style={{
                width: 'match_parent',
                height: 'match_parent',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 14,
                ...(x.next ? { backgroundColor: p.chipBg, borderWidth: 1, borderColor: p.chipBorder } : {}),
              }}
            >
              <TextWidget
                text={x.label}
                maxLines={1}
                allowFontScaling={false}
                style={{ fontSize: big ? 14 : 12, color: x.next ? p.gold : p.soft, fontFamily: FONT, textAlign: 'center' }}
              />
              <TextWidget
                text={x.time}
                maxLines={1}
                allowFontScaling={false}
                style={{ fontSize: big ? 18 : 15, color: x.next ? p.gold : p.text, fontFamily: FONT, textAlign: 'center' }}
              />
            </FlexWidget>
          </FlexWidget>
        ))}
      </OverlapWidget>
    </FlexWidget>
  )
}

function Tall({ view, p, height }: { view: WidgetView; p: Palette; height: number }) {
  const head = height >= 190
  const row = Math.min(46, Math.floor((height - (head ? 46 : 16)) / view.prayers.length))
  const size = row >= 38 ? 17 : row >= 29 ? 14 : 12
  return (
    <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', width: 'match_parent' }}>
      {head ? (
        <TextWidget
          text={view.hijri || view.city}
          maxLines={1}
          truncate="END"
          allowFontScaling={false}
          style={{ fontSize: 12, color: p.soft, fontFamily: FONT, textAlign: 'center', width: 'match_parent', marginBottom: 6 }}
        />
      ) : null}
      {view.prayers.map((x) => <TallRow key={x.label} x={x} p={p} row={row} size={size} />)}
    </FlexWidget>
  )
}

/** The name on the right and the time on the left, each written across the whole row. */
function TallRow({ x, p, row, size }: { x: WidgetPrayer; p: Palette; row: number; size: number }) {
  const line = (text: string, side: 'left' | 'right') => (
    <FlexWidget
      style={{ width: 'match_parent', height: 'match_parent', paddingHorizontal: 10, flexDirection: 'column', justifyContent: 'center' }}
    >
      <TextWidget
        text={text}
        maxLines={1}
        allowFontScaling={false}
        style={{
          fontSize: size,
          color: x.next ? p.gold : p.text,
          fontFamily: FONT,
          textAlign: side,
          width: 'match_parent',
        }}
      />
    </FlexWidget>
  )
  return (
    <OverlapWidget
      style={{
        width: 'match_parent',
        height: row,
        borderRadius: 12,
        ...(x.next ? { backgroundColor: p.chipBg, borderWidth: 1, borderColor: p.chipBorder } : {}),
      }}
    >
      {line(x.label, 'right')}
      {line(x.time, 'left')}
    </OverlapWidget>
  )
}
