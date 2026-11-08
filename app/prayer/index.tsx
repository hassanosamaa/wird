import React, { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  getPrayerDay, PRAYER_PLACES, PRAYER_METHODS,
  type PrayerDay, type PrayerTimings,
} from '@/api'
import { usePrayerSettings } from '@/store/prayer'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SurfaceCard, SkeletonList, EmptyState,
} from '@/components/ui'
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
  /** Sunrise is not a prayer; it is shown because the Fajr window ends there. */
  prayer: boolean
}

const SLOTS: Slot[] = [
  { key: 'Fajr', label: 'الفجر', icon: 'moon', prayer: true },
  { key: 'Sunrise', label: 'الشروق', icon: 'sun', prayer: false },
  { key: 'Dhuhr', label: 'الظهر', icon: 'sun', prayer: true },
  { key: 'Asr', label: 'العصر', icon: 'sun', prayer: true },
  { key: 'Maghrib', label: 'المغرب', icon: 'moon', prayer: true },
  { key: 'Isha', label: 'العشاء', icon: 'moon', prayer: true },
]

export default function PrayerTimesScreen() {
  const { colors, radius, typography } = useTokens()
  const { city, country, method, setPlace, setMethod } = usePrayerSettings()

  const [day, setDay] = useState<PrayerDay | null>(null)
  const [loading, setLoading] = useState(true)
  const [pickPlace, setPickPlace] = useState(false)
  const [pickMethod, setPickMethod] = useState(false)

  /** Ticks each minute so the countdown stays true without a timer per second. */
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    getPrayerDay(city, country, method)
      .then((d) => { if (live) setDay(d) })
      .catch(() => { if (live) setDay(null) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [city, country, method])

  const placeLabel =
    PRAYER_PLACES.find((p) => p.city === city && p.country === country)?.label ?? city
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
    const now = new Date()
    const nowAt = now.getHours() * 60 + now.getMinutes()

    const prayers = SLOTS.filter((s) => s.prayer)
      .map((s) => ({ slot: s, at: toMinutes(day.timings[s.key]) }))
      .filter((x): x is { slot: Slot; at: number } => x.at != null)

    const upcoming = prayers.find((x) => x.at > nowAt)
    // Past Isha the next one is tomorrow's Fajr, a day's wrap away.
    const target = upcoming ?? (prayers.length ? { ...prayers[0], at: prayers[0].at + 24 * 60 } : null)
    if (!target) return null

    const left = target.at - nowAt
    return {
      label: target.slot.label,
      hours: Math.floor(left / 60),
      minutes: left % 60,
    }
  }, [day])

  const nextKey = useMemo(() => {
    if (!day) return null
    const now = new Date()
    const nowAt = now.getHours() * 60 + now.getMinutes()
    const prayers = SLOTS.filter((s) => s.prayer)
      .map((s) => ({ key: s.key, at: toMinutes(day.timings[s.key]) }))
      .filter((x): x is { key: keyof PrayerTimings; at: number } => x.at != null)
    return (prayers.find((x) => x.at > nowAt) ?? prayers[0])?.key ?? null
  }, [day])

  return (
    <Screen pattern="star8">
      <ScreenHeader title="مواقيت الصلاة" subtitle={placeLabel} />

      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {loading ? <SkeletonList count={3} /> : null}

        {!loading && !day ? (
          <EmptyState
            icon="wifi"
            tone="error"
            title="تعذّر جلب المواقيت"
            hint="تأكد من الاتصال بالإنترنت ثم أعد المحاولة."
          />
        ) : null}

        {day ? (
          <>
            {/* ── The next prayer, which is the question being asked ──── */}
            {next ? (
              <SurfaceCard padding={20} tone>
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
                    ? `بعد ${toArabicNum(next.hours)} ساعة و${toArabicNum(next.minutes)} دقيقة`
                    : `بعد ${toArabicNum(next.minutes)} دقيقة`}
                </Text>
                {day.hijri ? (
                  <Text style={[s.hijri, { color: colors.textSecondary }]}>
                    {day.hijriMonth} · {day.gregorian}
                  </Text>
                ) : null}
              </SurfaceCard>
            ) : null}

            {/* ── The day ──────────────────────────────────────────────── */}
            <SurfaceCard padding={0}>
              {SLOTS.map((slot, i) => {
                const isNext = slot.key === nextKey
                return (
                  <View
                    key={slot.key}
                    style={[
                      s.row,
                      i < SLOTS.length - 1 ? { borderBottomColor: colors.separator } : null,
                      i < SLOTS.length - 1 ? s.rowDivided : null,
                      isNext ? { backgroundColor: alpha(colors.primary, 0.08) } : null,
                    ]}
                  >
                    <Icon
                      name={slot.icon}
                      size={18}
                      color={isNext ? colors.primary : colors.iconInactive}
                    />
                    <Text
                      style={[
                        s.rowLabel,
                        {
                          color: slot.prayer ? colors.textPrimary : colors.textSecondary,
                          fontWeight: isNext ? '800' : '600',
                        },
                      ]}
                    >
                      {slot.label}
                    </Text>
                    <Text
                      style={[
                        s.rowTime,
                        { color: isNext ? colors.primary : colors.textPrimary },
                      ]}
                    >
                      {arabicClock(day.timings[slot.key])}
                    </Text>
                  </View>
                )
              })}
            </SurfaceCard>

            {/* ── The night, for whoever stands in it ───────────────────── */}
            {day.timings.Lastthird || day.timings.Imsak ? (
              <SurfaceCard padding={16}>
                {day.timings.Imsak ? (
                  <View style={s.minorRow}>
                    <Text style={[s.minorLabel, { color: colors.textSecondary }]}>الإمساك</Text>
                    <Text style={[s.minorTime, { color: colors.textPrimary }]}>
                      {arabicClock(day.timings.Imsak)}
                    </Text>
                  </View>
                ) : null}
                {day.timings.Lastthird ? (
                  <View style={s.minorRow}>
                    <Text style={[s.minorLabel, { color: colors.textSecondary }]}>
                      الثلث الأخير من الليل
                    </Text>
                    <Text style={[s.minorTime, { color: colors.textPrimary }]}>
                      {arabicClock(day.timings.Lastthird)}
                    </Text>
                  </View>
                ) : null}
              </SurfaceCard>
            ) : null}

            {/* ── What the times depend on ─────────────────────────────── */}
            <SurfaceCard padding={0}>
              <Chooser
                icon="mosque"
                label="المدينة"
                value={placeLabel}
                onPress={() => setPickPlace(true)}
                divided
              />
              <Chooser
                icon="settings"
                label="طريقة الحساب"
                value={methodLabel}
                onPress={() => setPickMethod(true)}
              />
            </SurfaceCard>
          </>
        ) : null}
      </ScrollView>

      <PickSheet
        visible={pickPlace}
        title="المدينة"
        options={PRAYER_PLACES.map((p) => ({
          key: `${p.city}-${p.country}`,
          label: p.label,
          active: p.city === city && p.country === country,
          onPick: () => setPlace(p.city, p.country),
        }))}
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
    </Screen>
  )
}

function Chooser({
  icon, label, value, onPress, divided = false,
}: {
  icon: IconName
  label: string
  value: string
  onPress: () => void
  divided?: boolean
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View
        style={[
          s.chooser,
          divided ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } : null,
        ]}
      >
        <Icon name={icon} size={18} color={colors.primary} />
        <View style={s.flex}>
          <Text style={[s.chooserLabel, { color: colors.textSecondary }]}>{label}</Text>
          <Text style={[s.chooserValue, { color: colors.textPrimary }]} numberOfLines={1}>
            {value}
          </Text>
        </View>
        <View style={s.chevron}>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </View>
      </View>
    </PressableScale>
  )
}

/** One list, used for both the city and the method. */
function PickSheet({
  visible, title, options, onClose,
}: {
  visible: boolean
  title: string
  options: { key: string; label: string; active: boolean; onPick: () => void }[]
  onClose: () => void
}) {
  const { colors, radius, shadows, typography } = useTokens()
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

          <ScrollView showsVerticalScrollIndicator={false}>
            {options.map((o) => (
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
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 12 },
  flex: { flex: 1 },

  nextLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  nextName: { fontWeight: '800', textAlign: 'center', marginTop: 4 },
  nextIn: { fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  hijri: { fontSize: 11, textAlign: 'center', marginTop: 10 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowDivided: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { flex: 1, fontSize: 15 },
  rowTime: { fontSize: 16, fontWeight: '800' },

  minorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  minorLabel: { fontSize: 12 },
  minorTime: { fontSize: 13, fontWeight: '700' },

  chooser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  chooserLabel: { fontSize: 11, fontWeight: '600' },
  chooserValue: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  chevron: { transform: [{ rotate: '90deg' }] },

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
