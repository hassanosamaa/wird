import React, { useEffect, useMemo, useState } from 'react'
import { Animated, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useIsFocused } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { Icon } from '@/components/Icons'
import { HijriMonthArt } from '@/components/HijriMonthArt'
import { reckonedMonth } from '@/hijriMonth'
import { parseHijri } from '@/sunnahDay'
import { showAlert } from '@/components/AppAlert'
import { previewRecital, stopMorningRecitation } from '@/reminders'
import { savedRecital } from '@/services/fajrTawashih'
import type { RecitalKind } from '@/store/fajrTawashih'
import { PRAYERS, minutesOfClock } from '@/prayers'
import { useDaily } from '@/store/daily'
import type { PrayerDay } from '@/api'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { LIGHT_GLASS } from '@/theme/glass'
import { duration } from '@/animations/motion'

/** The month's picture: as tall as the room above the small cards. */
const MONTH_SIZE = 96
/** The tall card of the next prayer. */
const BIG_WIDTH = 128

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const WEEKDAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const MONTH = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

/**
 * The six the board shows.
 *
 * Sunrise is not a prayer and never carries a mark — it is here because it
 * is the end of Fajr's time, which is the one thing the morning is checked
 * for. Its index into the day's mark field is -1 for the same reason: there
 * is no bit for it, and never will be.
 */
const COLUMNS: {
  key: keyof PrayerDay['timings']
  label: string
  /** Its place in the day's five, or -1 where it is not one of them. */
  bit: number
}[] = [
  { key: 'Fajr', label: 'الفجر', bit: 0 },
  { key: 'Sunrise', label: 'الشروق', bit: -1 },
  { key: 'Dhuhr', label: 'الظهر', bit: 1 },
  { key: 'Asr', label: 'العصر', bit: 2 },
  { key: 'Maghrib', label: 'المغرب', bit: 3 },
  { key: 'Isha', label: 'العشاء', bit: 4 },
]

/** "٤:٤٨ ص", the way a board sets a time. */
function clockOf(value: string | undefined): string {
  const mins = minutesOfClock(value)
  if (mins == null) return '—'
  const h24 = Math.floor(mins / 60)
  const h = h24 % 12 === 0 ? 12 : h24 % 12
  const m = String(mins % 60).padStart(2, '0')
  return `${toArabicNum(h)}:${toArabicNum(m)} ${h24 < 12 ? 'ص' : 'م'}`
}

/** Which prayer is next, and how long until it. Tomorrow's dawn, at night. */
function nextOf(timings: PrayerDay['timings'], mins: number) {
  for (const p of PRAYERS) {
    const at = minutesOfClock(timings[p.key] as string | undefined)
    if (at != null && at > mins) return { label: p.label, key: p.key, left: at - mins }
  }
  const fajr = minutesOfClock(timings.Fajr)
  if (fajr == null) return null
  return { label: 'الفجر', key: 'Fajr' as const, left: 1440 - mins + fajr }
}

/** The two cards that carry a recording: Fajr its tawashih, Maghrib its ibtihalat. */
const RECITAL_OF: Partial<Record<keyof PrayerDay['timings'], { kind: RecitalKind; noun: string }>> = {
  Fajr: { kind: 'fajr', noun: 'تواشيح الفجر' },
  Maghrib: { kind: 'maghrib', noun: 'ابتهالات المغرب' },
}

/** "١٠ شعبان ١٤٤٧", out of the API's "10-08-1447" and its month name. */
function hijriLine(day: PrayerDay | null): string | null {
  if (!day?.hijri) return null
  const parts = day.hijri.split('-')
  if (parts.length !== 3) return null
  return `${toArabicNum(Number(parts[0]))} ${day.hijriMonth} ${toArabicNum(parts[2])}`
}

/** "بعد ٢ س ١٥ د" / "بعد ٤٠ د", for a prayer still to come today. */
function inLabel(left: number): string {
  const h = Math.floor(left / 60)
  const m = left % 60
  if (h === 0) return `بعد ${toArabicNum(m)} د`
  return m === 0 ? `بعد ${toArabicNum(h)} س` : `بعد ${toArabicNum(h)} س ${toArabicNum(m)} د`
}

/**
 * The prayer times, as a row of cards.
 *
 * The next prayer comes first and stands taller than the rest, filled in the
 * accent, with the countdown to it ticking to the second. The others follow
 * in the order they come round, each small and glassy: its name, its time,
 * and whether it is still ahead or already past — with a tick where it was
 * marked as prayed. The row scrolls sideways; the date sits above it.
 *
 * It keeps its own second hand. The screen it sits on carries the day's
 * list, the mushaf and a photograph behind all of it; re-rendering that to
 * move one digit would be an expensive clock.
 */
export function PrayerHero({
  day, trailing, scrollY,
}: {
  day: PrayerDay | null
  trailing?: React.ReactNode
  /** The page's scroll, when it pins this at the top: the date fades and the cards draw in. */
  scrollY?: Animated.Value
}) {
  const { colors, isDark } = useTokens()
  // Dark: the deep card. Light: a cream pane with the paper's gold edge.
  const card = isDark
    ? { backgroundColor: alpha(colors.bgFrom, 0.78) }
    : { backgroundColor: LIGHT_GLASS.frost, borderWidth: 1, borderColor: LIGHT_GLASS.frostEdge, overflow: 'hidden' as const }
  const progress = useDaily((s) => s.todayProgress())
  const marked = progress['prayers'] ?? 0
  // The pale gold is for the dark; on cream only the deep one holds as text.
  const accent = isDark ? colors.secondary : colors.primary

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1_000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date())
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])

  const timings = day?.timings
  const mins = now.getHours() * 60 + now.getMinutes()
  const next = timings ? nextOf(timings, mins) : null

  /* To the second, so the last minute is a countdown and not a still frame. */
  const secsLeft = next ? Math.max(0, next.left * 60 - now.getSeconds()) : 0
  const hours = Math.floor(secsLeft / 3600)
  const minutes = Math.floor((secsLeft % 3600) / 60)
  const seconds = secsLeft % 60
  const pad = (n: number) => toArabicNum(String(n).padStart(2, '0'))

  const hijri = hijriLine(day)
  // The month as the date line has it; the phone's own reckoning until that is known.
  const reckoned = useMemo(() => reckonedMonth(), [])
  const month = parseHijri(day?.hijri)?.month ?? reckoned
  const focused = useIsFocused()

  /*
   * Tapping Fajr or Maghrib plays its recording, the way the alarm will; a
   * second tap stops it. Not on the phone yet: say so, and offer the page
   * where it is downloaded.
   */
  const [playing, setPlaying] = useState<RecitalKind | null>(null)
  const playRecital = (kind: RecitalKind, noun: string) => {
    if (playing === kind) {
      stopMorningRecitation()
      setPlaying(null)
      return
    }
    if (Platform.OS !== 'android') {
      showAlert('مش متاح هنا', `${noun} بتشتغل على أندرويد بس.`)
      return
    }
    if (!savedRecital(kind)) {
      showAlert(`${noun} مش متحمّلة`, `حمّلها الأول مرة واحدة من صفحة التنبيهات، وبعدها تقدر تشغّلها من هنا من غير نت.`, [
        { text: 'بعدين', style: 'cancel' },
        { text: 'حمّلها', onPress: () => router.push('/notifications' as never) },
      ])
      return
    }
    if (previewRecital(kind)) setPlaying(kind)
    else showAlert('مش متاح هنا', 'التشغيل بيشتغل في النسخة المثبّتة على أندرويد.')
  }

  // The next prayer first, then the rest in the order they come round.
  const start = Math.max(0, COLUMNS.findIndex((c) => c.key === next?.key))
  const ordered = [...COLUMNS.slice(start), ...COLUMNS.slice(0, start)]

  return (
    <View style={s.wrap}>
      {/* The date alone heads the page — white in dark mode, ink in light: the day, then the hijri. */}
      <Animated.View
        style={[
          s.dateRow,
          scrollY ? { opacity: scrollY.interpolate({ inputRange: [0, 70], outputRange: [1, 0], extrapolate: 'clamp' }) } : null,
        ]}
      >
        <View style={s.flex}>
          <Text style={[s.dateMain, { color: isDark ? '#FFFFFF' : colors.textPrimary }]}>
            {WEEKDAY[now.getDay()]}
            {' '}{toArabicNum(now.getDate())} {MONTH[now.getMonth()]} {toArabicNum(now.getFullYear())}
          </Text>
          {hijri ? (
            <Text style={[s.dateSub, { color: isDark ? '#FFFFFF' : colors.textPrimary }]}>{hijri}</Text>
          ) : null}
        </View>
        {trailing}
      </Animated.View>

      <Animated.View
        style={scrollY ? {
          transform: [{ scale: scrollY.interpolate({ inputRange: [0, 120], outputRange: [1, 0.9], extrapolate: 'clamp' }) }],
        } : null}
      >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.row}
        style={s.rowScroll}
      >
        {ordered.map((column) => {
          const at = minutesOfClock(timings?.[column.key] as string | undefined)
          const done = column.bit >= 0 && (marked & (1 << column.bit)) !== 0
          const isNext = next?.key === column.key

          const recital = RECITAL_OF[column.key]
          const tappable = (child: React.ReactElement) =>
            recital ? (
              // Plain and pinned to the row's foot, like the cards beside it:
              // the scaling wrapper sat the card at the top of the row.
              <Pressable
                key={String(column.key)}
                onPress={() => playRecital(recital.kind, recital.noun)}
                style={({ pressed }) => [s.tap, { opacity: pressed ? 0.7 : 1 }]}
              >
                {child}
              </Pressable>
            ) : child
          const playMark = recital ? (
            <Icon
              name={playing === recital.kind ? 'x' : 'play'}
              size={11}
              color={playing === recital.kind ? accent : colors.textSecondary}
            />
          ) : null

          if (isNext) {
            return tappable(
              <View
                key={String(column.key)}
                style={[s.big, { borderRadius: 22 }, card]}
              >
                {/* The same deep card as the rest, warmed a touch so the
                    next prayer stands out without a frame round it. */}
                <LinearGradient
                  colors={[alpha(accent, 0.16), alpha(accent, 0)]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={s.smallHead}>
                  <View style={[s.bigIcon, { backgroundColor: alpha(accent, 0.25) }]}>
                    <Icon name="mosque" size={13} color={accent} />
                  </View>
                  <View style={s.flex} />
                  {playMark}
                </View>
                <Text style={[s.bigName, { color: accent }]} adjustsFontSizeToFit minimumFontScale={0.75}>{column.label}</Text>
                <Text style={[s.bigTime, { color: colors.textPrimary }]}>
                  {clockOf(timings?.[column.key] as string | undefined)}
                </Text>
                <View style={[s.rule, { backgroundColor: isDark ? alpha('#FFFFFF', 0.12) : alpha(colors.textPrimary, 0.12) }]} />
                <Text style={[s.count, { color: colors.textPrimary }]}>
                  {`${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
                </Text>
                <Text style={[s.countLabel, { color: colors.textSecondary }]}>
                  متبقي على الأذان
                </Text>
              </View>
            )
          }

          const ahead = at != null && at > mins
          return tappable(
            <View
              key={String(column.key)}
              style={[s.small, { borderRadius: 18 }, card]}
            >
              <View style={s.smallHead}>
                <Text style={[s.smallName, { color: colors.textSecondary }]} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {column.label}
                </Text>
                {done ? <Icon name="check" size={12} color={accent} /> : null}
                {playMark}
              </View>
              <Text style={[s.smallTime, { color: colors.textPrimary }]}>
                {clockOf(timings?.[column.key] as string | undefined)}
              </Text>
              <Text style={[s.smallNote, { color: colors.textSecondary }]} adjustsFontSizeToFit minimumFontScale={0.75}>
                {at == null ? '' : ahead ? inLabel(at - mins) : done ? 'صلّيتها' : 'مضى وقتها'}
              </Text>
            </View>
          )
        })}
      </ScrollView>
      {/* The month's picture, in the room the small cards leave beside the tall one. */}
      {month ? (
        <View style={s.monthRow} pointerEvents="none">
          <View style={s.monthSkip} />
          <View style={s.month}>
            <HijriMonthArt month={month} size={MONTH_SIZE} delay={duration.slow} still={!focused} />
          </View>
        </View>
      ) : null}
      </Animated.View>
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { paddingTop: 2 },
  flex: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateMain: { fontSize: 12, fontWeight: '600', textAlign: 'left' },
  dateSub: { fontSize: 12, fontWeight: '600', marginTop: 2, opacity: 0.85, textAlign: 'left' },

  rowScroll: { marginTop: 8, marginHorizontal: -14 },
  row: { paddingHorizontal: 14, gap: 8, alignItems: 'flex-end' },

  // A row, so it passes over the tall card whichever way the page runs.
  monthRow: { position: 'absolute', top: 0, start: 0, end: 0, flexDirection: 'row' },
  monthSkip: { width: BIG_WIDTH },
  month: { flex: 1, alignItems: 'center' },

  big: {
    width: BIG_WIDTH,
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 11,
    overflow: 'hidden',
  },
  bigIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  bigName: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  bigTime: { fontSize: 22, fontWeight: '700', marginTop: 2, textAlign: 'left' },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: 7 },
  count: { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'left' },
  countLabel: { fontSize: 10, fontWeight: '600', marginTop: 2, textAlign: 'left' },

  tap: { alignSelf: 'flex-end' },
  glow: { textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } },
  small: { width: 88, paddingHorizontal: 10, paddingVertical: 9 },
  smallHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallName: { fontSize: 12, fontWeight: '700', textAlign: 'left', flexGrow: 1, flexShrink: 1 },
  smallTime: { fontSize: 15, fontWeight: '700', marginTop: 4, textAlign: 'left' },
  smallNote: { fontSize: 9, fontWeight: '600', marginTop: 5, textAlign: 'left' },
})
