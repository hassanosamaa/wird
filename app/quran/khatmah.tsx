import React, { useMemo, useState } from 'react'
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Screen, ScreenHeader, SurfaceCard, SectionHeading } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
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

export default function KhatmahScreen() {
  const insets = useSafeAreaInsets()
  const { colors, radius } = useTokens()
  const { khatmah, setDailyPages, resetKhatmah, reminder, setReminder } = useQuranStore()

  const [busy, setBusy] = useState(false)
  // Expo Go ships without the notifications native module, so the row is
  // shown but explained rather than failing on tap.
  const remindersSupported = useMemo(() => areRemindersSupported(), [])

  const read = khatmah.pagesRead.length
  const pct = Math.min(1, read / TOTAL_PAGES)
  const todayCount = khatmah.history[dayKey(new Date())] ?? 0
  const streak = useMemo(() => streakOf(khatmah.history), [khatmah.history])
  const remainingDays = Math.ceil((TOTAL_PAGES - read) / Math.max(1, khatmah.dailyPages))

  const toggleReminder = async (enabled: boolean) => {
    setBusy(true)
    try {
      if (!enabled) {
        await cancelWirdReminder()
        setReminder({ ...reminder, enabled: false })
        return
      }
      const ok = await scheduleWirdReminder(reminder.hour, reminder.minute, khatmah.dailyPages)
      if (!ok) {
        Alert.alert(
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
      await scheduleWirdReminder(next.hour, next.minute, khatmah.dailyPages)
    }
  }

  const confirmReset = () => {
    Alert.alert(
      'بدء ختمة جديدة',
      'سيُمسح تقدّم الختمة الحالية. سجل الأيام المتتالية لن يتأثر.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'ابدأ من جديد', style: 'destructive', onPress: resetKhatmah },
      ],
    )
  }

  return (
    <Screen pattern="arabesque">
      <ScreenHeader title="الختمة" subtitle="تقدّمك في المصحف وورد اليوم" />

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Progress ──────────────────────────────────────────────────── */}
        <SurfaceCard padding={18}>
          <View style={s.pctRow}>
            <Text style={[s.pct, { color: colors.primary }]}>
              {toArabicNum(Math.round(pct * 100))}٪
            </Text>
            <Text style={[s.pctMeta, { color: colors.textSecondary }]}>
              {toArabicNum(read)} من {toArabicNum(TOTAL_PAGES)} صفحة
            </Text>
          </View>

          <View style={[s.track, { backgroundColor: alpha(colors.primary, 0.14) }]}>
            <View
              style={[s.fill, { backgroundColor: colors.primary, width: `${pct * 100}%` }]}
            />
          </View>

          <Text style={[s.estimate, { color: colors.textSecondary }]}>
            {read > 0
              ? `على وردك الحالي تتبقّى ${toArabicNum(remainingDays)} يومًا لإتمام الختمة`
              : 'تُحتسب الصفحة تلقائيًا بمجرد قراءتها في المصحف'}
          </Text>
        </SurfaceCard>

        {/* ── Today ─────────────────────────────────────────────────────── */}
        <View style={s.statRow}>
          <SurfaceCard padding={16} style={s.statCard}>
            <Text style={[s.statNum, { color: colors.textPrimary }]}>
              {toArabicNum(todayCount)}
            </Text>
            <Text style={[s.statLabel, { color: colors.textSecondary }]}>صفحات اليوم</Text>
          </SurfaceCard>
          <SurfaceCard padding={16} style={s.statCard}>
            <Text style={[s.statNum, { color: colors.textPrimary }]}>
              {toArabicNum(streak)}
            </Text>
            <Text style={[s.statLabel, { color: colors.textSecondary }]}>أيام متتالية</Text>
          </SurfaceCard>
        </View>

        {/* ── Daily wird ────────────────────────────────────────────────── */}
        <SectionHeading title="الورد اليومي" />
        <SurfaceCard padding={16}>
          <View style={s.stepRow}>
            <Text style={[s.stepLabel, { color: colors.textPrimary }]}>
              {toArabicNum(khatmah.dailyPages)} صفحات يوميًا
            </Text>
            <View style={s.stepBtns}>
              <StepBtn onPress={() => setDailyPages(khatmah.dailyPages - 1)} />
              <StepBtn flip onPress={() => setDailyPages(khatmah.dailyPages + 1)} />
            </View>
          </View>
        </SurfaceCard>

        {/* ── Reminder ──────────────────────────────────────────────────── */}
        <SectionHeading title="التذكير" />
        <SurfaceCard padding={16}>
          <View style={s.stepRow}>
            <View style={s.flex}>
              <Text style={[s.stepLabel, { color: colors.textPrimary }]}>تذكير بالورد</Text>
              {!remindersSupported ? (
                <Text style={[s.hint, { color: colors.textSecondary }]}>
                  يحتاج نسخة مبنية من التطبيق
                </Text>
              ) : null}
            </View>
            <Switch
              value={reminder.enabled}
              onValueChange={toggleReminder}
              disabled={busy || !remindersSupported}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          {reminder.enabled ? (
            <View style={[s.stepRow, s.timeRow, { borderTopColor: colors.border }]}>
              <Text style={[s.stepLabel, { color: colors.textSecondary }]}>
                الساعة {toArabicNum(reminder.hour)}
              </Text>
              <View style={s.stepBtns}>
                <StepBtn onPress={() => shiftHour(-1)} />
                <StepBtn flip onPress={() => shiftHour(1)} />
              </View>
            </View>
          ) : null}
        </SurfaceCard>

        {/* ── Reset ─────────────────────────────────────────────────────── */}
        <PressableScale onPress={confirmReset} haptic="Medium" scaleTo={0.97}>
          <View
            style={[
              s.reset,
              { borderColor: alpha(colors.error, 0.4), borderRadius: radius.lg },
            ]}
          >
            <Text style={[s.resetText, { color: colors.error }]}>بدء ختمة جديدة</Text>
          </View>
        </PressableScale>
      </ScrollView>
    </Screen>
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
            backgroundColor: colors.surface,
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
  content: { paddingHorizontal: 16, gap: 14 },

  pctRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 12 },
  pct: { fontSize: 34, fontWeight: '800' },
  pctMeta: { fontSize: 12 },

  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  estimate: { fontSize: 11, marginTop: 12, lineHeight: 17 },

  statRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 24, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 4 },

  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timeRow: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  flex: { flex: 1 },
  stepLabel: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 11, marginTop: 3 },
  stepBtns: { flexDirection: 'row', gap: 8 },
  stepBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },

  reset: {
    marginTop: 6,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  resetText: { fontSize: 14, fontWeight: '700' },
})
