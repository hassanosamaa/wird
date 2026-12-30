import React, { useEffect, useMemo, useState } from 'react'
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { useLocalSearchParams } from 'expo-router'
import {
  atCoords, getReckonedDay, methodFor, PRAYER_PLACES, PRAYER_METHODS,
  type PrayerDay, type PrayerTimings,
} from '@/api'
import { tuned, TUNE_MAX, type TunedPrayer } from '@/prayerTune'
import { usePrayerSettings } from '@/store/prayer'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SkeletonList, EmptyState, SearchField } from '@/components/ui'
import { showAlert } from '@/components/AppAlert'
import { SettingsPage, SettingsGroup, SettingsRow, useSettingsCard } from '@/components/SettingsGroup'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** "19:42" or "19:42 (EET)" -> minutes since midnight, or null. */
function toMinutes(value: string | undefined): number | null {
  if (!value) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

/** "19:42 (EET)" -> "٧:٤٢ م" — the clock most people here read. */
function arabicClock(value: string | undefined): string {
  const at = toMinutes(value)
  if (at == null) return '—'
  const h24 = Math.floor(at / 60)
  const m = at % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  const suffix = h24 < 12 ? 'ص' : 'م'
  return `${toArabicNum(h12)}:${toArabicNum(m).padStart(2, '٠')} ${suffix}`
}

interface Slot {
  key: keyof PrayerTimings
  label: string
  icon: IconName
  /**
   * The hour's own mihrab, drawn in the next-prayer card when it is next.
   *
   * Sunrise borrows the noon arch: it has no adhan and so no scene of its
   * own, and of the five the high sun is the nearest thing to it.
   */
  scene: IconName
  /** Sunrise is not a prayer; it is shown because the Fajr window ends there. */
  prayer: boolean
}

const SLOTS: Slot[] = [
  { key: 'Fajr', label: 'الفجر', icon: 'moon', scene: 'adhanFajr', prayer: true },
  { key: 'Sunrise', label: 'الشروق', icon: 'sun', scene: 'adhanDhuhr', prayer: false },
  { key: 'Dhuhr', label: 'الظهر', icon: 'sun', scene: 'adhanDhuhr', prayer: true },
  { key: 'Asr', label: 'العصر', icon: 'sun', scene: 'adhanAsr', prayer: true },
  { key: 'Maghrib', label: 'المغرب', icon: 'moon', scene: 'adhanMaghrib', prayer: true },
  { key: 'Isha', label: 'العشاء', icon: 'moon', scene: 'adhanIsha', prayer: true },
]

/**
 * How much of the gap between two adhans is behind you.
 *
 * The number beneath it already says how long is left; the ring says what
 * share of the wait that is, which a number cannot — ten minutes before Asr
 * and ten minutes before Fajr are the same sentence and very different
 * positions in a day.
 *
 * Drawn as a dashed circle whose gap is the part not yet elapsed, started at
 * the top rather than at three o'clock.
 */
function CountdownRing({
  progress, size, color, track,
}: {
  progress: number
  size: number
  color: string
  track: string
}) {
  const stroke = Math.max(3, Math.round(size * 0.075))
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const done = Math.min(1, Math.max(0, progress))

  return (
    <Svg width={size} height={size}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={track}
        strokeWidth={stroke}
        fill="none"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={circumference * (1 - done)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  )
}

export default function PrayerTimesScreen() {
  const { colors, typography } = useTokens()
  const glassCard = useSettingsCard()
  const { city, country, method, placeLabel: savedLabel, tune, setPlace, setMethod, nudge, clearTune } = usePrayerSettings()
  const [locating, setLocating] = useState(false)

  // A city picked: its times, by the authority its mosques follow.
  const pickCity = (c: string, cc: string) => { setPlace(c, cc); setMethod(methodFor(cc)) }

  /** «موقعي الحالي»: the phone's own position, named by the nearest town. */
  const locate = async () => {
    let Location: typeof import('expo-location')
    try { Location = require('expo-location') } catch {
      showAlert('مش متاح', 'تحديد الموقع محتاج نسخة أحدث من التطبيق. اختار مدينتك من القايمة.')
      return
    }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        showAlert('محتاجين إذن الموقع', 'اسمح للتطبيق يعرف موقعك عشان المواعيد تبقى مظبوطة لمكانك، أو اختار مدينتك من القايمة.')
        return
      }
      setLocating(true)
      const pos = (await Location.getLastKnownPositionAsync())
        ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
      const { latitude, longitude } = pos.coords
      let name = 'موقعي الحالي'
      let cc = ''
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude, longitude })
        if (g) { name = g.city || g.subregion || g.region || name; cc = g.isoCountryCode ?? '' }
      } catch { /* the name is only for show */ }
      setPlace(atCoords(latitude, longitude), cc, name)
      if (cc) setMethod(methodFor(cc))
    } catch {
      showAlert('معرفناش نحدد موقعك', 'اتأكد إن الـ GPS شغّال وجرّب تاني، أو اختار مدينتك من القايمة.')
    } finally {
      setLocating(false)
    }
  }

  // As reckoned; what is shown is this with the reader's own minutes on it, so a press shows at once.
  const [reckoned, setReckoned] = useState<PrayerDay | null>(null)
  const day = useMemo(() => reckoned && { ...reckoned, timings: tuned(reckoned.timings, tune) }, [reckoned, tune])
  // «?edit=1»: opened from the adhan's settings, to move the times.
  const { edit } = useLocalSearchParams<{ edit?: string }>()
  const [editing, setEditing] = useState(edit === '1')
  const changed = Object.keys(tune).length > 0
  const [loading, setLoading] = useState(true)
  const [pickPlace, setPickPlace] = useState(false)
  const [pickMethod, setPickMethod] = useState(false)

  /** The countdown reads to the second, so the clock moves with it. */
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    getReckonedDay(city, country, method)
      .then((d) => { if (live) setReckoned(d) })
      .catch(() => { if (live) setReckoned(null) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [city, country, method])

  const placeLabel = city.startsWith('@')
    ? `📍 ${savedLabel ?? 'موقعي الحالي'}`
    : PRAYER_PLACES.find((p) => p.city === city && p.country === country)?.label ?? city
  const methodLabel =
    PRAYER_METHODS.find((m) => m.id === method)?.label ?? ''

  /**
   * Which prayer is next, and how long until it.
   *
   * Only the five count: the sun rising is not something to be called to, and
   * putting it in the countdown would mean the next prayer after Fajr appears
   * to be twenty minutes away when it is six hours.
   */
  const next = useMemo(() => {
    if (!day) return null
    const nowAt = now.getHours() * 60 + now.getMinutes()
    const nowSecs = nowAt * 60 + now.getSeconds()

    const prayers = SLOTS.filter((s) => s.prayer)
      .map((s) => ({ slot: s, at: toMinutes(day.timings[s.key]) }))
      .filter((x): x is { slot: Slot; at: number } => x.at != null)

    const upcoming = prayers.find((x) => x.at > nowAt)
    // Past Isha the next one is tomorrow's Fajr, a day's wrap away.
    const target = upcoming ?? (prayers.length ? { ...prayers[0], at: prayers[0].at + 24 * 60 } : null)
    if (!target) return null

    /*
     * How long the whole wait was, so the ring has something to be a share
     * of: from the adhan before this one to this one. Before the day's first
     * adhan that is yesterday's Isha, which is not loaded, so the gap falls
     * back to the longest the five ever leave between them.
     */
    const earlier = prayers.filter((x) => x.at <= nowAt)
    const from = earlier.length
      ? earlier[earlier.length - 1].at
      : target.at - 8 * 60
    const span = Math.max(1, (target.at - from) * 60)
    const left = Math.max(0, target.at * 60 - nowSecs)

    return {
      label: target.slot.label,
      scene: target.slot.scene,
      hours: Math.floor(left / 3600),
      minutes: Math.floor((left % 3600) / 60),
      seconds: left % 60,
      through: Math.min(1, Math.max(0, (span - left) / span)),
    }
  }, [day, now])

  const nextKey = useMemo(() => {
    if (!day) return null
    const nowAt = now.getHours() * 60 + now.getMinutes()
    const prayers = SLOTS.filter((s) => s.prayer)
      .map((s) => ({ key: s.key, at: toMinutes(day.timings[s.key]) }))
      .filter((x): x is { key: keyof PrayerTimings; at: number } => x.at != null)
    return (prayers.find((x) => x.at > nowAt) ?? prayers[0])?.key ?? null
  }, [day, now])

  const border = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <SettingsPage title="مواقيت الصلاة" subtitle={placeLabel}>
      {loading ? <View style={s.state}><SkeletonList count={3} /></View> : null}

      {!loading && !day ? (
        <View style={s.state}>
          <EmptyState
            icon="wifi"
            tone="error"
            title="تعذّر جلب المواقيت"
            hint="تأكد من الاتصال بالإنترنت ثم أعد المحاولة."
          />
        </View>
      ) : null}

      {day ? (
        <>
          {/* ── The next prayer, which is the question being asked ──── */}
          {next ? (
            <View
              style={[
                s.hero,
                glassCard.style,
              ]}
            >
              <View style={s.nextRow}>
                <CountdownRing
                  progress={next.through}
                  size={74}
                  color={colors.secondary}
                  track={alpha(colors.secondary, 0.18)}
                />
                <View style={s.flex}>
                  <Text style={[s.nextLabel, { color: colors.textSecondary }]}>
                    الصلاة القادمة
                  </Text>
                  <Text
                    style={[s.nextName, { color: colors.primary, fontSize: typography.title }]}
                  >
                    {next.label}
                  </Text>
                  <Text style={[s.nextIn, { color: colors.textPrimary }]}>
                    {next.hours > 0
                      ? `بعد ${toArabicNum(next.hours)} ساعة و${toArabicNum(next.minutes)} دقيقة و${toArabicNum(next.seconds)} ثانية`
                      : next.minutes > 0
                        ? `بعد ${toArabicNum(next.minutes)} دقيقة و${toArabicNum(next.seconds)} ثانية`
                        : `بعد ${toArabicNum(next.seconds)} ثانية`}
                  </Text>
                  {day.hijri ? (
                    <Text style={[s.hijri, { color: colors.textSecondary }]}>
                      {day.hijriMonth} · {day.gregorian}
                    </Text>
                  ) : null}
                </View>
                {/* The coming hour under its own arch. */}
                <Icon name={next.scene} size={52} />
              </View>
            </View>
          ) : null}

          {/* ── The day ──────────────────────────────────────────────── */}
          <SettingsGroup
            title="مواقيت اليوم"
            footer={editing ? 'كل ضغطة دقيقة. الأذان والإقامة والتنبيهات والويدجت بيمشوا على الوقت ده. لو هتعدّل الفجر أو المغرب في الصيام، اتأكد من مواعيد مسجدك.' : undefined}
          >
            {SLOTS.map((slot) => {
              const isNext = slot.key === nextKey
              const by = slot.prayer ? tune[slot.key as TunedPrayer] ?? 0 : 0
              const note = [isNext ? 'الصلاة القادمة' : null, by ? movedBy(by) : null].filter(Boolean).join(' · ')
              const clock = arabicClock(day.timings[slot.key])
              return (
                <SettingsRow
                  key={slot.key}
                  icon={slot.icon}
                  iconColor={isNext ? colors.secondary : undefined}
                  label={slot.label}
                  desc={note || undefined}
                  right={
                    <Stepper
                      on={editing && slot.prayer}
                      label={`${slot.label}، ${clock}`}
                      by={by}
                      onStep={(n) => nudge(slot.key as TunedPrayer, n)}
                    >
                      <Text
                        style={[
                          s.rowTime,
                          editing && slot.prayer ? s.stepTime : null,
                          {
                            color: isNext
                              ? colors.secondary
                              : slot.prayer ? colors.textPrimary : colors.textSecondary,
                            fontWeight: isNext ? '800' : '600',
                          },
                        ]}
                      >
                        {clock}
                      </Text>
                    </Stepper>
                  }
                />
              )
            })}
            <SettingsRow
              icon={editing ? 'check' : 'edit'}
              label={editing ? 'خلصت التعديل' : 'عدّل المواقيت'}
              desc={editing ? undefined : 'قدّم أو أخّر أي صلاة بالدقيقة، زي مسجدك'}
              onPress={() => setEditing(!editing)}
            />
            {changed ? <SettingsRow icon="repeat" label="رجّع المواقيت الأصلية" onPress={clearTune} /> : null}
          </SettingsGroup>

          {/* ── The night, for whoever stands in it ───────────────────── */}
          {day.timings.Lastthird || day.timings.Imsak ? (
            <SettingsGroup title="الليل">
              {day.timings.Imsak ? (
                <SettingsRow icon="moon" label="الإمساك" value={arabicClock(day.timings.Imsak)} />
              ) : null}
              {day.timings.Lastthird ? (
                <SettingsRow
                  icon="compass"
                  label="الثلث الأخير من الليل"
                  value={arabicClock(day.timings.Lastthird)}
                />
              ) : null}
            </SettingsGroup>
          ) : null}

          {/* ── What the times depend on ─────────────────────────────── */}
          <SettingsGroup title="الإعدادات">
            <SettingsRow
              icon="mosque"
              label="المدينة"
              value={locating ? 'بيحدد موقعك…' : placeLabel}
              onPress={() => setPickPlace(true)}
            />
            <SettingsRow
              icon="settings"
              label="طريقة الحساب"
              value={methodLabel}
              onPress={() => setPickMethod(true)}
            />
          </SettingsGroup>
        </>
      ) : null}

      <PickSheet
        visible={pickPlace}
        title="المدينة"
        searchable
        options={[
          {
            key: 'here',
            label: city.startsWith('@') ? `📍 موقعي الحالي · ${savedLabel ?? ''}` : '📍 موقعي الحالي',
            active: city.startsWith('@'),
            onPick: () => { void locate() },
            pinned: true,
          },
          ...PRAYER_PLACES.map((p) => ({
            key: `${p.city}-${p.country}`,
            label: p.label,
            active: p.city === city && p.country === country,
            onPick: () => pickCity(p.city, p.country),
          })),
        ]}
        onClose={() => setPickPlace(false)}
      />

      <PickSheet
        visible={pickMethod}
        title="طريقة الحساب"
        options={PRAYER_METHODS.map((m) => ({
          key: String(m.id),
          label: m.label,
          active: m.id === method,
          onPick: () => setMethod(m.id),
        }))}
        onClose={() => setPickMethod(false)}
      />
    </SettingsPage>
  )
}

/** «متأخرة ٣ د»: how far a prayer was moved from its reckoned time. */
const movedBy = (by: number) => `${by > 0 ? 'متأخرة' : 'متقدمة'} ${toArabicNum(Math.abs(by))} د`

/** A time between a − and a +, a minute a press; the time alone when `on` is off. */
function Stepper({ on, label, by, onStep, children }: {
  on: boolean; label: string; by: number; onStep: (n: number) => void; children: React.ReactNode
}) {
  const { colors, radius, typography } = useTokens()
  if (!on) return <>{children}</>
  const button = (n: 1 | -1) => {
    const off = n > 0 ? by >= TUNE_MAX : by <= -TUNE_MAX
    return (
      <PressableScale
        onPress={() => onStep(n)}
        disabled={off}
        haptic="Light"
        scaleTo={0.9}
        accessibilityLabel={`${n > 0 ? 'أخّر' : 'قدّم'} ${label} دقيقة`}
        accessibilityState={{ disabled: off }}
      >
        <View style={[s.step, { borderRadius: radius.full, borderColor: colors.borderControl, opacity: off ? 0.35 : 1 }]}>
          <Text style={[s.stepSign, { color: colors.textPrimary, fontSize: typography.subtitle }]}>{n > 0 ? '+' : '−'}</Text>
        </View>
      </PressableScale>
    )
  }
  return <View style={s.stepper}>{button(-1)}{children}{button(1)}</View>
}

/** One list, used for both the city and the method. */
function PickSheet({
  visible, title, options, onClose, searchable = false,
}: {
  visible: boolean
  title: string
  /** `pinned`: stays whatever is searched for («موقعي الحالي»). */
  options: { key: string; label: string; active: boolean; onPick: () => void; pinned?: boolean }[]
  onClose: () => void
  searchable?: boolean
}) {
  const { colors, radius, shadows, typography } = useTokens()
  const [q, setQ] = useState('')
  const plain = (x: string) => x.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase()
  const shown = q.trim()
    ? options.filter((o) => o.pinned || plain(o.label).includes(plain(q.trim())) || plain(o.key).includes(plain(q.trim())))
    : options
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            s.sheet,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <Text
            style={[s.sheetTitle, { color: colors.textPrimary, fontSize: typography.subtitle }]}
          >
            {title}
          </Text>

          {searchable ? <SearchField value={q} onChangeText={setQ} placeholder="ابحث عن مدينة…" /> : null}
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {shown.map((o) => (
              <PressableScale
                key={o.key}
                onPress={() => { o.onPick(); onClose() }}
                haptic="Light"
                scaleTo={0.98}
              >
                <View
                  style={[
                    s.option,
                    {
                      backgroundColor: o.active ? alpha(colors.primary, 0.1) : colors.surface,
                      borderColor: o.active ? alpha(colors.primary, 0.4) : colors.border,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <Text style={[s.optionText, { color: colors.textPrimary }]}>{o.label}</Text>
                  {o.active ? <Icon name="check" size={16} color={colors.primary} /> : null}
                </View>
              </PressableScale>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  state: { marginTop: 20 },

  hero: { marginTop: 20, borderRadius: 18, padding: 18 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  nextLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  nextName: { fontWeight: '800', textAlign: 'center', marginTop: 4 },
  nextIn: { fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  hijri: { fontSize: 11, textAlign: 'center', marginTop: 10 },

  rowTime: { fontSize: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  // One width for every hour, so the buttons stand in two straight columns.
  stepTime: { width: 84, textAlign: 'center' },
  step: { width: 44, height: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontWeight: '700' },

  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    padding: 16,
    paddingTop: 10,
    maxHeight: '80%',
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  optionText: { fontSize: 14, fontWeight: '600' },
})
