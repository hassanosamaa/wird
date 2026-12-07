import React, { useEffect, useMemo, useState } from 'react'
import { Platform, StyleSheet, Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { Circle } from 'react-native-svg'
import { showAlert } from '@/components/AppAlert'
import { SURAH_NAMES } from '@/api'
import { SettingsPage, SettingsGroup, SettingsRow, useSettingsCard } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { UNIT_LABEL, UNIT_PAGES, type WirdUnit } from '@/wird'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import {
  scheduleWirdReminder, cancelWirdReminder, areRemindersSupported,
} from '@/notifications'

/** A complete mushaf. */
const TOTAL_PAGES = 604

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function dayKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + m + '-' + day
}

/**
 * Consecutive days ending today — or yesterday, so that a day still in
 * progress does not read as a broken streak.
 */
function streakOf(history: Record<string, number>): number {
  let streak = 0
  const cursor = new Date()
  if (!history[dayKey(cursor)]) cursor.setDate(cursor.getDate() - 1)
  while (history[dayKey(cursor)]) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/** Days the whole wird was read, in a row up to today (or yesterday). */
function fullRunOf(history: Record<string, number>, target: number): number {
  let run = 0
  const cursor = new Date()
  if ((history[dayKey(cursor)] ?? 0) < target) cursor.setDate(cursor.getDate() - 1)
  while ((history[dayKey(cursor)] ?? 0) >= target) {
    run++
    cursor.setDate(cursor.getDate() - 1)
  }
  return run
}

function dateOf(t: number) {
  const d = new Date(t)
  return `${toArabicNum(d.getDate())}/${toArabicNum(d.getMonth() + 1)}/${toArabicNum(d.getFullYear())}`
}

/** What a day's wird can be: the mushaf's own divisions, nothing in between. */
const WIRD_UNITS: { unit: WirdUnit; note: string; days: number }[] = [
  { unit: 'juz', note: 'حوالي ٢٠ صفحة', days: 30 },
  { unit: 'hizb', note: 'حوالي ١٠ صفحات', days: 60 },
  { unit: 'quarter', note: 'حوالي صفحتين ونص', days: 240 },
]

/**
 * The khatmah, kept calm: one ring for the whole mushaf, today's wird named
 * from where to where with a way straight into it, two quiet numbers, and the
 * choice of how much a day — then the reminder, and starting over tucked away.
 */
export default function KhatmahScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const glassCard = useSettingsCard()
  const { khatmah, setWirdUnit, resetKhatmah, reminder, setReminder } = useQuranStore()
  const plan = useQuranStore((st) => st.wirdPlan)
  const ensureWirdPlan = useQuranStore((st) => st.ensureWirdPlan)

  const [busy, setBusy] = useState(false)
  // Expo Go ships without the notifications native module, so the row is
  // shown but explained rather than failing on tap.
  const remindersSupported = useMemo(() => areRemindersSupported(), [])

  const read = khatmah.pagesRead.length
  const pct = Math.min(1, read / TOTAL_PAGES)
  const todayCount = khatmah.history[dayKey(new Date())] ?? 0
  const streak = useMemo(() => streakOf(khatmah.history), [khatmah.history])

  // The wird is a juz, a hizb or a quarter of one — nothing in between. A
  // page count saved before that becomes the nearest of the three, once.
  const unit: WirdUnit = khatmah.wirdUnit
    ?? (khatmah.dailyPages >= 15 ? 'juz' : khatmah.dailyPages >= 6 ? 'hizb' : 'quarter')
  useEffect(() => {
    if (!khatmah.wirdUnit) setWirdUnit(unit)
  }, [khatmah.wirdUnit, unit, setWirdUnit])
  useEffect(() => { ensureWirdPlan() }, [ensureWirdPlan, khatmah.wirdUnit, khatmah.dailyPages])

  const chosen = WIRD_UNITS.find((u) => u.unit === unit) ?? WIRD_UNITS[1]
  const remainingDays = Math.ceil(((TOTAL_PAGES - read) / TOTAL_PAGES) * chosen.days)
  const target = Math.max(1, khatmah.dailyPages)
  const todayPct = Math.min(1, todayCount / target)
  const done = todayCount >= target
  const fullDays = useMemo(() => Object.values(khatmah.history).filter((n) => n >= target).length, [khatmah.history, target])
  const weeks = useMemo(() => Math.floor(fullRunOf(khatmah.history, target) / 7), [khatmah.history, target])
  const expected = dateOf(Date.now() + remainingDays * 86400000)
  const past = khatmah.done ?? []

  const chooseUnit = async (next: WirdUnit) => {
    setWirdUnit(next)
    // An enabled reminder says how much to read, so it is rescheduled with the new amount.
    if (reminder.enabled) {
      await scheduleWirdReminder(reminder.hour, reminder.minute, UNIT_PAGES[next], UNIT_LABEL[next])
    }
  }

  const toggleReminder = async (enabled: boolean) => {
    setBusy(true)
    try {
      if (!enabled) {
        await cancelWirdReminder()
        setReminder({ ...reminder, enabled: false })
        return
      }
      const ok = await scheduleWirdReminder(reminder.hour, reminder.minute, khatmah.dailyPages, UNIT_LABEL[unit])
      if (!ok) {
        showAlert(
          remindersSupported ? 'التذكير يحتاج إذنًا' : 'التذكير غير متاح هنا',
          remindersSupported
            ? 'لم يُسمح للتطبيق بإرسال الإشعارات. فعّل الإذن من إعدادات الجهاز ثم أعد المحاولة.'
            : 'الإشعارات المجدولة لا تعمل داخل Expo Go. ستعمل في نسخة التطبيق المبنية.',
        )
        return
      }
      setReminder({ ...reminder, enabled: true })
    } finally {
      setBusy(false)
    }
  }

  const shiftHour = async (delta: number) => {
    const next = { ...reminder, hour: (reminder.hour + delta + 24) % 24 }
    setReminder(next)
    // An enabled reminder has to be rescheduled, or it keeps the old time.
    if (next.enabled) {
      await scheduleWirdReminder(next.hour, next.minute, khatmah.dailyPages, UNIT_LABEL[unit])
    }
  }

  const confirmReset = () => {
    showAlert(
      'بدء ختمة جديدة',
      'سيُمسح تقدّم الختمة الحالية. سجل الأيام المتتالية لن يتأثر.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'ابدأ من جديد', style: 'destructive', onPress: resetKhatmah },
      ],
    )
  }

  const border = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const card = glassCard.style

  return (
    <SettingsPage title="ختمتي" subtitle="خطوة خطوة، لحد ما تختم">
      {/* ── The whole khatmah, as one calm ring ─────────────────────────── */}
      <View style={[s.hero, card]}>
        <Ring pct={pct} color={colors.primary} track={alpha(colors.primary, 0.12)}>
          <Text style={[s.ringPct, { color: colors.textPrimary }]}>{toArabicNum(Math.round(pct * 100))}٪</Text>
          <Text style={[s.ringOf, { color: colors.textSecondary }]}>من المصحف</Text>
        </Ring>
        <View style={s.heroText}>
          <Text style={[s.heroBig, { color: colors.textPrimary }]}>
            {toArabicNum(read)}{' '}
            <Text style={[s.heroSmall, { color: colors.textSecondary }]}>من {toArabicNum(TOTAL_PAGES)} صفحة</Text>
          </Text>
          <Text style={[s.heroNote, { color: colors.textSecondary }]}>
            {read > 0
              ? `فاضل حوالي ${toArabicNum(remainingDays)} يوم وتختم بإذن الله`
              : 'الصفحة بتتحسب لوحدها أول ما تقرأها في المصحف'}
          </Text>
        </View>
      </View>

      {/* ── Today's wird: where it starts, where it ends ────────────────── */}
      <SectionTitle text="ورد اليوم" />
      <View style={[s.today, card]}>
        {plan ? (
          <View style={s.span}>
            <SpanEnd label="من" surah={plan.from[0]} ayah={plan.from[1]} />
            <Icon name="arrowLeft" size={16} color={colors.iconInactive} />
            <SpanEnd label="إلى" surah={plan.to[0]} ayah={plan.to[1]} />
          </View>
        ) : null}

        <View style={s.todayBarRow}>
          <View style={[s.todayTrack, { backgroundColor: alpha(colors.secondary, 0.14) }]}>
            <View
              style={[
                s.todayFill,
                { width: `${todayPct * 100}%`, backgroundColor: done ? colors.success : colors.secondary },
              ]}
            />
          </View>
          <Text style={[s.todayCount, { color: done ? colors.success : colors.textSecondary }]}>
            {done
              ? 'خلصت ورد النهارده، تقبّل الله'
              : `${toArabicNum(todayCount)} من حوالي ${toArabicNum(target)} صفحة`}
          </Text>
        </View>

        {plan && !done ? (
          <PressableScale
            onPress={() => router.push(`/quran/${plan.from[0]}?ayah=${plan.from[1]}` as never)}
            haptic="Medium"
            scaleTo={0.97}
          >
            <View style={[s.startBtn, { backgroundColor: colors.primary }]}>
              <Icon name="read" size={17} color={colors.textOnPrimary} />
              <Text style={[s.startTxt, { color: colors.textOnPrimary }]}>
                {todayCount > 0 ? 'كمّل ورد اليوم' : 'ابدأ ورد اليوم'}
              </Text>
            </View>
          </PressableScale>
        ) : null}
      </View>

      {/* ── Two quiet numbers ───────────────────────────────────────────── */}
      <View style={s.tiles}>
        <Tile icon="read" value={toArabicNum(todayCount)} label="صفحة النهارده" style={card} />
        <Tile icon="flame" value={toArabicNum(streak)} label={streak === 1 ? 'يوم متواصل' : 'أيام متواصلة'} style={card} />
      </View>

      {/* ── Where it stands, and where it is going ───────────────────── */}
      <SettingsGroup title="إحصاءات الختمة">
        <SettingsRow icon="read" label="ورد اليوم" value={`${toArabicNum(todayCount)} من ${toArabicNum(target)} صفحة · ${toArabicNum(Math.round(todayPct * 100))}٪`} />
        <SettingsRow icon="check" label="أيام خلّصت فيها الورد" value={toArabicNum(fullDays)} />
        <SettingsRow icon="flame" label="أسابيع متتالية" value={toArabicNum(weeks)} />
        <SettingsRow icon="clock" label="الختمة المتوقعة" value={read < TOTAL_PAGES ? expected : 'ختمت'} />
      </SettingsGroup>

      {past.length ? (
        <SettingsGroup title="ختماتك السابقة">
          {past.slice().reverse().map((k, i) => (
            <SettingsRow
              key={k.finishedAt}
              icon="trophy"
              iconColor={colors.primary}
              label={`الختمة رقم ${toArabicNum(past.length - i)}`}
              value={k.startedAt
                ? `${dateOf(k.startedAt)} ← ${dateOf(k.finishedAt)} · ${toArabicNum(Math.max(1, Math.round((k.finishedAt - k.startedAt) / 86400000)))} يوم`
                : dateOf(k.finishedAt)}
            />
          ))}
        </SettingsGroup>
      ) : null}

      {/* ── How much a day ──────────────────────────────────────────────── */}
      <SectionTitle text="وردك كل يوم" />
      <View style={[s.seg, { backgroundColor: alpha(colors.textSecondary, 0.08) }]}>
        {WIRD_UNITS.map((u) => {
          const on = unit === u.unit
          return (
            <PressableScale key={u.unit} onPress={() => chooseUnit(u.unit)} haptic="Light" scaleTo={0.96} style={s.flex}>
              <View
                style={[
                  s.segItem,
                  on && { backgroundColor: glassCard.style.backgroundColor, borderColor: glassCard.style.borderColor },
                ]}
              >
                <Text
                  style={[
                    s.segTxt,
                    { color: on ? colors.primary : colors.textSecondary, fontWeight: on ? '800' : '600' },
                  ]}
                >
                  {UNIT_LABEL[u.unit]}
                </Text>
              </View>
            </PressableScale>
          )
        })}
      </View>
      <Text style={[s.segNote, { color: colors.textSecondary }]}>
        {chosen.note} في اليوم · الختمة كلها في {toArabicNum(chosen.days)} يوم
      </Text>

      {/* ── Reminder ──────────────────────────────────────────────────── */}
      <SettingsGroup title="التذكير">
        <SettingsRow
          icon="bell"
          label="فكّرني بالورد"
          desc={!remindersSupported ? 'يحتاج نسخة مبنية من التطبيق' : undefined}
          right={
            <Switch
              value={reminder.enabled}
              onValueChange={toggleReminder}
              disabled={busy || !remindersSupported}
              trackColor={{ false: colors.separator, true: colors.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.separator}
            />
          }
        />
        {reminder.enabled ? (
          <SettingsRow
            icon="clock"
            label={`الساعة ${toArabicNum(reminder.hour)}`}
            right={
              <View style={s.stepBtns}>
                <StepBtn onPress={() => shiftHour(-1)} />
                <StepBtn flip onPress={() => shiftHour(1)} />
              </View>
            }
          />
        ) : null}
      </SettingsGroup>

      {/* ── Starting over: there, but out of the way ────────────────────── */}
      <PressableScale onPress={confirmReset} haptic="Medium" scaleTo={0.97}>
        <Text style={[s.reset, { color: colors.textSecondary }]}>بدء ختمة جديدة</Text>
      </PressableScale>
    </SettingsPage>
  )
}

function SectionTitle({ text }: { text: string }) {
  const { colors } = useTokens()
  return <Text style={[s.section, { color: colors.textPrimary }]}>{text}</Text>
}

/** One end of today's span: the surah's name, and the ayah under it. */
function SpanEnd({ label, surah, ayah }: { label: string; surah: number; ayah: number }) {
  const { colors } = useTokens()
  return (
    <View style={s.spanEnd}>
      <Text style={[s.spanLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[s.spanSurah, { color: colors.textPrimary }]}>
        {SURAH_NAMES[surah] ?? toArabicNum(surah)}
      </Text>
      <Text style={[s.spanAyah, { color: colors.secondary }]}>آية {toArabicNum(ayah)}</Text>
    </View>
  )
}

function Tile({ icon, value, label, style }: {
  icon: 'read' | 'flame'; value: string; label: string; style: object
}) {
  const { colors } = useTokens()
  return (
    <View style={[s.tile, style]}>
      <View style={[s.tileIcon, { backgroundColor: alpha(colors.secondary, 0.12) }]}>
        <Icon name={icon} size={18} color={colors.secondary} />
      </View>
      <Text style={[s.tileValue, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[s.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  )
}

/** A thin ring that fills clockwise from the top. */
function Ring({ pct, color, track, children }: {
  pct: number; color: string; track: string; children: React.ReactNode
}) {
  const size = 112
  const stroke = 9
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {pct > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - pct)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={s.ringCenter}>{children}</View>
    </View>
  )
}

/** A chevron stepper. `flip` turns it to point the other way. */
function StepBtn({ onPress, flip = false }: { onPress: () => void; flip?: boolean }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.stepBtn,
          {
            backgroundColor: colors.surface2,
            borderColor: colors.border,
            borderRadius: radius.md,
            transform: [{ rotate: flip ? '180deg' : '0deg' }],
          },
        ]}
      >
        <Icon name="chevron" size={16} color={colors.textPrimary} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  section: { fontSize: 18, fontWeight: '800', textAlign: 'left', marginTop: 28, marginBottom: 12 },

  hero: { marginTop: 20, borderRadius: 22, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringCenter: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  ringPct: { fontSize: 26, fontWeight: '800' },
  ringOf: { fontSize: 11, marginTop: 1 },
  heroText: { flex: 1, gap: 8 },
  heroBig: { fontSize: 24, fontWeight: '800', textAlign: 'left' },
  heroSmall: { fontSize: 13, fontWeight: '500' },
  heroNote: { fontSize: 13, lineHeight: 21, textAlign: 'left' },

  today: { borderRadius: 22, padding: 18, gap: 16 },
  span: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spanEnd: { flex: 1, alignItems: 'center', gap: 3 },
  spanLabel: { fontSize: 11 },
  spanSurah: { fontSize: 17, fontWeight: '800' },
  spanAyah: { fontSize: 12.5, fontWeight: '700' },
  todayBarRow: { gap: 8 },
  todayTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  todayFill: { height: '100%', borderRadius: 3 },
  todayCount: { fontSize: 12.5, textAlign: 'left' },
  startBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: 16,
  },
  startTxt: { fontSize: 15, fontWeight: '800' },

  tiles: { flexDirection: 'row', gap: 12, marginTop: 14 },
  tile: { flex: 1, borderRadius: 20, padding: 16, gap: 4 },
  tileIcon: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  tileValue: { fontSize: 24, fontWeight: '800', textAlign: 'left' },
  tileLabel: { fontSize: 12.5, textAlign: 'left' },

  seg: { flexDirection: 'row', padding: 4, borderRadius: 16, gap: 4 },
  segItem: {
    paddingVertical: 11, borderRadius: 12, alignItems: 'center',
    borderWidth: 1, borderColor: 'transparent',
  },
  segTxt: { fontSize: 14.5 },
  segNote: { fontSize: 12.5, marginTop: 10, textAlign: 'left', paddingHorizontal: 4 },

  stepBtns: { flexDirection: 'row', gap: 8 },
  stepBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },

  reset: {
    fontSize: 13.5, fontWeight: '600', textAlign: 'center',
    marginTop: 30, paddingVertical: 10, textDecorationLine: 'underline',
  },
})
