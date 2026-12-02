import React, { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg'
import * as Haptics from 'expo-haptics'
import { Screen, ScreenHeader, EmptyState } from '@/components/ui'
import { usePrayerSettings } from '@/store/prayer'
import { useTokens } from '@/theme/ThemeProvider'

type LocationModule = typeof import('expo-location')

/**
 * expo-location, when this build carries it (versionCode 19 on). Required
 * here and not imported above: on an older build its native side is missing,
 * importing it throws, and the page would take the whole app down with it.
 */
function loadLocation(): LocationModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-location') as LocationModule
  } catch {
    return null
  }
}

/** The Kaaba. */
const KAABA = { lat: 21.4225, lng: 39.8262 }

/** The cities the prayer times offer, for when the phone's own place is not given. */
const CITY_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
  Cairo: { lat: 30.0444, lng: 31.2357, name: 'القاهرة' },
  Alexandria: { lat: 31.2001, lng: 29.9187, name: 'الإسكندرية' },
  Giza: { lat: 30.0131, lng: 31.2089, name: 'الجيزة' },
  Mecca: { lat: 21.3891, lng: 39.8579, name: 'مكة' },
  Makkah: { lat: 21.3891, lng: 39.8579, name: 'مكة' },
  Medina: { lat: 24.4672, lng: 39.6111, name: 'المدينة' },
  Riyadh: { lat: 24.7136, lng: 46.6753, name: 'الرياض' },
  Dubai: { lat: 25.2048, lng: 55.2708, name: 'دبي' },
}

/** Within this many degrees, the phone is facing the qibla. */
const ALIGNED = 5

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

/** The great-circle bearing from a place to the Kaaba, degrees clockwise from true north. */
function qiblaBearing(lat: number, lng: number): number {
  const φ1 = rad(lat)
  const φ2 = rad(KAABA.lat)
  const Δλ = rad(KAABA.lng - lng)
  const θ = Math.atan2(Math.sin(Δλ), Math.cos(φ1) * Math.tan(φ2) - Math.sin(φ1) * Math.cos(Δλ))
  return (deg(θ) + 360) % 360
}

/** Kilometres to the Kaaba, along the earth. */
function distanceKm(lat: number, lng: number): number {
  const dφ = rad(KAABA.lat - lat)
  const dλ = rad(KAABA.lng - lng)
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(dλ / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/** -180…180: how far to turn, clockwise positive. */
function turnBy(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180
}

function toArabicNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** «١٬٢٣٠». */
function arabicThousands(n: number): string {
  return toArabicNum(Math.round(n).toLocaleString('en-US')).replace(/,/g, '٬')
}

type Place = { lat: number; lng: number; label: string }

/**
 * «القبلة»: a compass that turns with the phone, the Kaaba marked on its
 * rim, and a word on which way to turn until it sits under the pointer at
 * the top.
 *
 * The place comes from the phone's location when it is allowed, and from the
 * city chosen for the prayer times when it is not; the heading from the
 * phone's compass, true north where the phone can work it out.
 */
export default function QiblaScreen() {
  const { colors, typography, spacing, radius } = useTokens()
  const { width } = useWindowDimensions()
  const city = usePrayerSettings((s) => s.city)

  const Location = useRef(loadLocation()).current
  const [place, setPlace] = useState<Place | null>(null)
  const [heading, setHeading] = useState<number | null>(null)
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [denied, setDenied] = useState(false)

  /** The dial's turn, carried on past 360 so it never spins the long way round. */
  const [dialTurn, setDialTurn] = useState(0)
  const lastHeading = useRef<number | null>(null)

  const fallback = CITY_COORDS[city]

  // The place: the phone's, else the prayer city's.
  useEffect(() => {
    let alive = true
    const fromCity = () => {
      if (alive && fallback) setPlace({ lat: fallback.lat, lng: fallback.lng, label: fallback.name })
    }
    if (!Location) { fromCity(); return }
    ;(async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync()
        if (status !== 'granted') { setDenied(true); fromCity(); return }
        const last = await Location.getLastKnownPositionAsync()
        if (last && alive) setPlace({ lat: last.coords.latitude, lng: last.coords.longitude, label: 'من موقعك' })
        const now = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        if (alive) setPlace({ lat: now.coords.latitude, lng: now.coords.longitude, label: 'من موقعك' })
      } catch {
        fromCity()
      }
    })()
    return () => { alive = false }
  }, [Location, fallback])

  // The heading, as the phone turns.
  useEffect(() => {
    if (!Location) return
    let sub: { remove: () => void } | null = null
    let alive = true
    Location.watchHeadingAsync((h) => {
      const value = h.trueHeading >= 0 ? h.trueHeading : h.magHeading
      setHeading(value)
      setAccuracy(h.accuracy)
      const prev = lastHeading.current
      lastHeading.current = value
      // The dial turns against the phone, by the short way from where it was.
      setDialTurn((t) => (prev == null ? -value : t - turnBy(prev, value)))
    })
      .then((s) => { if (alive) sub = s; else s.remove() })
      .catch(() => {})
    return () => { alive = false; sub?.remove() }
  }, [Location])

  const bearing = place ? qiblaBearing(place.lat, place.lng) : null
  const turn = bearing != null && heading != null ? turnBy(heading, bearing) : null
  const aligned = turn != null && Math.abs(turn) <= ALIGNED

  // One tap of the hand when the qibla is reached, not a buzz for every reading inside it.
  const wasAligned = useRef(false)
  useEffect(() => {
    if (aligned && !wasAligned.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    wasAligned.current = aligned
  }, [aligned])

  const size = Math.min(300, width - spacing.xl * 2)
  const c = size / 2
  const ring = c - 14

  if (!place) {
    return (
      <Screen>
        <ScreenHeader title="القبلة" />
        <EmptyState
          icon="compass"
          title={denied ? 'محتاجين مكانك' : 'بنحدّد مكانك…'}
          hint={denied ? 'اسمح للتطبيق يعرف موقعك، أو اختار مدينتك من مواقيت الصلاة.' : undefined}
        />
      </Screen>
    )
  }

  const noCompass = !Location
  const say = noCompass
    ? 'حدّث التطبيق من المتجر عشان البوصلة تشتغل'
    : heading == null
      ? 'بنقرا البوصلة…'
      : aligned
        ? 'انت في اتجاه القبلة'
        : turn! > 0
          ? `لفّ ناحية اليمين ${toArabicNum(Math.round(turn!))}°`
          : `لفّ ناحية اليسار ${toArabicNum(Math.round(-turn!))}°`

  const marks = ['ش', 'ق', 'ج', 'غ']

  return (
    <Screen>
      <ScreenHeader title="القبلة" subtitle={place.label} />
      <View style={[s.body, { paddingHorizontal: spacing.md, gap: spacing.lg }]}>
        <Text
          style={[s.say, { color: aligned ? colors.primary : colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.title }]}
          accessibilityLiveRegion="polite"
        >
          {say}
        </Text>

        <View style={{ width: size, height: size + 16 }}>
          {/* The phone's own direction: fixed at the top, the dial turns under it. */}
          <Svg width={size} height={16} style={s.pointer}>
            <Path d={`M ${c - 9} 0 L ${c + 9} 0 L ${c} 14 Z`} fill={aligned ? colors.primary : colors.textPrimary} />
          </Svg>
          <View style={{ width: size, height: size, transform: [{ rotate: `${noCompass ? 0 : dialTurn}deg` }] }}>
            <Svg width={size} height={size}>
              <Circle cx={c} cy={c} r={ring} fill={colors.surface} stroke={colors.borderControl} strokeWidth={2} />
              {Array.from({ length: 72 }, (_, i) => {
                const a = rad(i * 5)
                const long = i % 18 === 0
                const r1 = ring - (long ? 14 : i % 2 === 0 ? 8 : 5)
                return (
                  <Line
                    key={i}
                    x1={c + ring * Math.sin(a)} y1={c - ring * Math.cos(a)}
                    x2={c + r1 * Math.sin(a)} y2={c - r1 * Math.cos(a)}
                    stroke={long ? colors.textPrimary : colors.border}
                    strokeWidth={long ? 2 : 1}
                  />
                )
              })}
              {marks.map((m, i) => {
                const a = rad(i * 90)
                const r = ring - 30
                return (
                  <SvgText
                    key={m}
                    x={c + r * Math.sin(a)} y={c - r * Math.cos(a) + 6}
                    fontSize={typography.subtitle} fontFamily={typography.arabicUIBold}
                    fill={i === 0 ? colors.error : colors.textSecondary}
                    textAnchor="middle"
                  >
                    {m}
                  </SvgText>
                )
              })}
              {bearing != null ? (
                <G>
                  {/* From the centre to the Kaaba on the rim. */}
                  <Line
                    x1={c} y1={c}
                    x2={c + (ring - 44) * Math.sin(rad(bearing))} y2={c - (ring - 44) * Math.cos(rad(bearing))}
                    stroke={colors.primary} strokeWidth={3} strokeLinecap="round"
                  />
                  <G x={c + (ring - 30) * Math.sin(rad(bearing))} y={c - (ring - 30) * Math.cos(rad(bearing))}>
                    {/* The Kaaba: a dark cube with its gold band — filled gold once faced. */}
                    <Path d="M -11 -11 H 11 V 11 H -11 Z" fill={aligned ? colors.primary : colors.textPrimary} stroke={colors.primary} strokeWidth={2} />
                    <Line x1={-11} y1={-4} x2={11} y2={-4} stroke={aligned ? colors.textOnPrimary : colors.primary} strokeWidth={2.5} />
                  </G>
                </G>
              ) : null}
              <Circle cx={c} cy={c} r={5} fill={colors.textPrimary} />
            </Svg>
          </View>
        </View>

        <View style={[s.facts, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md }]}>
          <Fact label="اتجاه القبلة" value={bearing != null ? `${toArabicNum(Math.round(bearing))}° من الشمال` : '—'} />
          <View style={[s.rule, { backgroundColor: colors.border }]} />
          <Fact label="المسافة لمكة" value={`${arabicThousands(distanceKm(place.lat, place.lng))} كم`} />
        </View>

        <Text style={[s.hint, { color: colors.textSecondary, fontFamily: typography.arabicUI, fontSize: typography.caption }]}>
          {accuracy != null && accuracy < 2
            ? 'البوصلة محتاجة تتظبط: حرّك الموبايل في الهوا على شكل رقم ٨'
            : 'خلّي الموبايل مسطّح، وبعيد عن الحديد والمغناطيس'}
        </Text>
      </View>
    </Screen>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  const { colors, typography } = useTokens()
  return (
    <View style={s.fact}>
      <Text style={{ color: colors.textSecondary, fontFamily: typography.arabicUI, fontSize: typography.caption }}>{label}</Text>
      <Text style={{ color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.body }}>{value}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  say: { textAlign: 'center' },
  pointer: { alignSelf: 'center' },
  facts: { flexDirection: 'row', alignSelf: 'stretch', borderWidth: 1, alignItems: 'center' },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  rule: { width: 1, alignSelf: 'stretch' },
  hint: { textAlign: 'center' },
})

