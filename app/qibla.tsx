import React, { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { usePrayerSettings } from '@/store/prayer'
import { PRAYER_PLACES, prayerPlacePoint } from '@/api'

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
 * «القبلة»: an instrument, green and gold — a gold bezel held still, the
 * dial turning inside it with the phone, the Kaaba on its rim and a gold
 * needle pointing at it, and a word on which way to turn until the Kaaba
 * sits under the marker at the top.
 *
 * The place comes from the phone's location when it is allowed, and from the
 * city chosen for the prayer times when it is not; the heading from the
 * phone's compass, true north where the phone can work it out.
 */
export default function QiblaScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const city = usePrayerSettings((s) => s.city)
  const country = usePrayerSettings((s) => s.country)
  const method = usePrayerSettings((s) => s.method)
  const savedLabel = usePrayerSettings((s) => s.placeLabel)

  const Location = useRef(loadLocation()).current
  const [place, setPlace] = useState<Place | null>(null)
  const [heading, setHeading] = useState<number | null>(null)
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [denied, setDenied] = useState(false)

  /** The dial's turn, carried on past 360 so it never spins the long way round. */
  const [dialTurn, setDialTurn] = useState(0)
  const lastHeading = useRef<number | null>(null)

  // The place is the one chosen for the prayer times — «موقعي الحالي» or a
  // city — so the qibla and the times always agree.
  const placeName = city.startsWith('@')
    ? (savedLabel ?? 'موقعك')
    : PRAYER_PLACES.find((p) => p.city === city && p.country === country)?.label ?? city
  useEffect(() => {
    let alive = true
    const known = CITY_COORDS[city]
    if (known) setPlace({ lat: known.lat, lng: known.lng, label: placeName })
    prayerPlacePoint(city, country, method)
      .then((pt) => { if (alive && pt) setPlace({ lat: pt.lat, lng: pt.lng, label: placeName }) })
      .catch(() => {})
    return () => { alive = false }
  }, [city, country, method, placeName])

  // The heading, as the phone turns.
  useEffect(() => {
    if (!Location) return
    let sub: { remove: () => void } | null = null
    let alive = true
    // The compass reads true north through the location service, so it asks
    // for it — only for the heading; the place is the prayer times' own.
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => { if (status !== 'granted') setDenied(true) })
      .catch(() => {})
      .then(() => Location.watchHeadingAsync((h) => {
      const value = h.trueHeading >= 0 ? h.trueHeading : h.magHeading
      setHeading(value)
      setAccuracy(h.accuracy)
      const prev = lastHeading.current
      lastHeading.current = value
      // The dial turns against the phone, by the short way from where it was.
      setDialTurn((t) => (prev == null ? -value : t - turnBy(prev, value)))
    }))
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

  const size = Math.min(340, width - 32)
  const c = size / 2
  const bezel = c - 6
  const face = bezel - 9
  const tickOut = face - 4

  const noCompass = !Location
  const say = !place
    ? denied ? 'محتاجين مكانك' : 'بنحدّد مكانك…'
    : noCompass
      ? 'حدّث التطبيق من المتجر عشان البوصلة تشتغل'
      : heading == null
        ? 'بنقرا البوصلة…'
        : aligned
          ? 'انت في اتجاه القبلة'
          : turn! > 0
            ? `لفّ ناحية اليمين ${toArabicNum(Math.round(turn!))}°`
            : `لفّ ناحية اليسار ${toArabicNum(Math.round(-turn!))}°`

  /** A point on the dial: `d` degrees clockwise from its north, `r` from its centre. */
  const at = (d: number, r: number) => ({ x: c + r * Math.sin(rad(d)), y: c - r * Math.cos(rad(d)) })
  const cardinals = [
    { d: 0, ch: 'ش' },
    { d: 90, ch: 'ق' },
    { d: 180, ch: 'ج' },
    { d: 270, ch: 'غ' },
  ]

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <LinearGradient colors={[DEEP, NIGHT]} style={StyleSheet.absoluteFill} />
      {/* A glow behind the dial, gold over green. */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(232,196,110,0.16)', 'rgba(232,196,110,0)']}
        style={[StyleSheet.absoluteFill, { height: '55%' }]}
      />

      <View style={[s.top, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
          <View style={s.back}>
            <Icon name="arrow" size={18} color={CREAM} />
          </View>
        </PressableScale>
        <View style={s.titleBox}>
          <Text style={s.title}>القبلة</Text>
          {place ? <Text style={s.sub}>{place.label}</Text> : null}
        </View>
        <View style={s.backSpace} />
      </View>

      <View style={s.body}>
        <Text style={[s.say, { color: aligned ? GOLD_LIGHT : CREAM }]} accessibilityLiveRegion="polite">
          {say}
        </Text>
        {!place && denied ? (
          <Text style={s.hint}>اسمح للتطبيق يعرف موقعك، أو اختار مدينتك من مواقيت الصلاة.</Text>
        ) : null}

        <View style={{ width: size, height: size + 24 }}>
          {/* The phone's own direction: a gold marker fixed at the top, the dial turns under it. */}
          <Svg width={size} height={24} style={s.pointer}>
            <Path d={`M ${c - 12} 0 L ${c + 12} 0 L ${c} 22 Z`} fill={aligned ? '#FFF1C4' : GOLD_LIGHT} stroke={GOLD_DARK} strokeWidth={1} />
          </Svg>

          <View style={{ width: size, height: size }}>
            {/* The dial, turning with the phone. */}
            <View style={{ width: size, height: size, transform: [{ rotate: `${noCompass ? 0 : dialTurn}deg` }] }}>
              <Svg width={size} height={size}>
                <Defs>
                  <RadialGradient id="face" cx="50%" cy="45%" r="55%">
                    <Stop offset="0" stopColor="#1C6158" />
                    <Stop offset="0.7" stopColor="#0E3D37" />
                    <Stop offset="1" stopColor="#082824" />
                  </RadialGradient>
                  <SvgLinear id="needleGold" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor={GOLD_DARK} />
                    <Stop offset="0.5" stopColor="#FFF1C4" />
                    <Stop offset="1" stopColor={GOLD_LIGHT} />
                  </SvgLinear>
                  <SvgLinear id="needleSilver" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#8E9AA0" />
                    <Stop offset="0.5" stopColor="#F4F7F8" />
                    <Stop offset="1" stopColor="#B8C2C6" />
                  </SvgLinear>
                </Defs>

                <Circle cx={c} cy={c} r={face} fill="url(#face)" />
                <Circle cx={c} cy={c} r={face - 50} fill="none" stroke="rgba(232,196,110,0.22)" strokeWidth={1} />

                {/* A tick every 3°, longer every 15°, longest at the four quarters. */}
                {Array.from({ length: 120 }, (_, i) => {
                  const d = i * 3
                  const quarter = d % 90 === 0
                  const major = d % 15 === 0
                  const a = at(d, tickOut)
                  const b = at(d, tickOut - (quarter ? 14 : major ? 10 : 5))
                  return (
                    <Line
                      key={i}
                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                      stroke={major ? GOLD_LIGHT : 'rgba(232,196,110,0.45)'}
                      strokeWidth={quarter ? 2.5 : major ? 1.5 : 1}
                    />
                  )
                })}

                {/* The degrees every 30°, upright to the rim like a ship's compass. */}
                {[30, 60, 120, 150, 210, 240, 300, 330].map((d) => {
                  const p = at(d, tickOut - 24)
                  return (
                    <SvgText
                      key={d}
                      x={p.x} y={p.y + 4}
                      fontSize={11}
                      fill="rgba(255,241,196,0.8)"
                      textAnchor="middle"
                      transform={`rotate(${d} ${p.x} ${p.y})`}
                    >
                      {toArabicNum(d)}
                    </SvgText>
                  )
                })}

                {/* The quarters: north in red, the rest in gold. */}
                {cardinals.map(({ d, ch }) => {
                  const p = at(d, tickOut - 30)
                  return (
                    <SvgText
                      key={ch}
                      x={p.x} y={p.y + 8}
                      fontSize={22}
                      fontWeight="bold"
                      fill={d === 0 ? '#FF8A7A' : GOLD_LIGHT}
                      textAnchor="middle"
                      transform={`rotate(${d} ${p.x} ${p.y})`}
                    >
                      {ch}
                    </SvgText>
                  )
                })}

                {bearing != null ? (
                  <G transform={`rotate(${bearing} ${c} ${c})`}>
                    {/* The needle: gold toward the Kaaba, silver behind. */}
                    <Path d={`M ${c} ${c - face + 64} L ${c + 11} ${c} L ${c - 11} ${c} Z`} fill="url(#needleGold)" stroke={GOLD_DARK} strokeWidth={0.8} />
                    <Path d={`M ${c} ${c + face - 64} L ${c + 11} ${c} L ${c - 11} ${c} Z`} fill="url(#needleSilver)" stroke="#6E7A80" strokeWidth={0.8} />

                    {/* The Kaaba where the needle points: black, its gold band and its door. */}
                    <G transform={`translate(${c} ${c - face + 38})`}>
                      <Circle r={21} fill={aligned ? 'rgba(255,241,196,0.5)' : 'rgba(232,196,110,0.22)'} />
                      <Rect x={-12} y={-12} width={24} height={24} rx={2} fill="#141414" stroke={GOLD_LIGHT} strokeWidth={1.2} />
                      <Rect x={-12} y={-6} width={24} height={4} fill={GOLD_LIGHT} />
                      <Rect x={3} y={1} width={5} height={10} fill={GOLD_DARK} />
                    </G>
                  </G>
                ) : null}

                {/* The hub. */}
                <Circle cx={c} cy={c} r={13} fill={GOLD_DARK} />
                <Circle cx={c} cy={c} r={9} fill="url(#needleGold)" />
              </Svg>
            </View>

            {/* The bezel, held still around the dial. */}
            <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <SvgLinear id="bezel" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#FFF1C4" />
                  <Stop offset="0.35" stopColor={GOLD_LIGHT} />
                  <Stop offset="0.7" stopColor={GOLD_DARK} />
                  <Stop offset="1" stopColor={GOLD_LIGHT} />
                </SvgLinear>
              </Defs>
              <Circle cx={c} cy={c} r={bezel} fill="none" stroke="url(#bezel)" strokeWidth={10} />
              <Circle
                cx={c} cy={c} r={bezel + 5}
                fill="none"
                stroke={aligned ? '#FFF1C4' : 'rgba(255,241,196,0.25)'}
                strokeWidth={aligned ? 3 : 1}
              />
            </Svg>
          </View>
        </View>

        {place ? (
          <View style={s.facts}>
            <Fact label="اتجاه القبلة" value={bearing != null ? `${toArabicNum(Math.round(bearing))}° من الشمال` : '—'} />
            <View style={s.rule} />
            <Fact label="المسافة لمكة" value={`${arabicThousands(distanceKm(place.lat, place.lng))} كم`} />
          </View>
        ) : null}

        <Text style={s.hint}>
          {accuracy != null && accuracy < 2
            ? 'البوصلة محتاجة تتظبط: حرّك الموبايل في الهوا على شكل رقم ٨'
            : 'خلّي الموبايل مسطّح، وبعيد عن الحديد والمغناطيس'}
        </Text>
      </View>
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.fact}>
      <Text style={s.factLabel}>{label}</Text>
      <Text style={s.factValue}>{value}</Text>
    </View>
  )
}

/** A compass is an instrument: the same green, gold and cream in either theme. */
const DEEP = '#0F3F39'
const NIGHT = '#061C19'
const GOLD_LIGHT = '#E8C46E'
const GOLD_DARK = '#9A7526'
const CREAM = '#FBF3DC'

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: NIGHT },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  backSpace: { width: 44 },
  titleBox: { flex: 1, alignItems: 'center' },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 22, color: CREAM },
  sub: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: GOLD_LIGHT },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 22 },
  say: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 22, textAlign: 'center' },
  pointer: { alignSelf: 'center' },
  facts: {
    flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', padding: 16, borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.45)',
  },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  factLabel: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: 'rgba(251,243,220,0.7)' },
  factValue: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, color: CREAM },
  rule: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(232,196,110,0.35)' },
  hint: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: 'rgba(251,243,220,0.65)', textAlign: 'center' },
})
