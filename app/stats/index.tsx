import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SettingsPage, SettingsGroup, SettingsRow } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useDaily, SUGGESTIONS } from '@/store/daily'
import { monthSummary, dayKey } from '@/stats'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

/** Sunday first, as the week is read here. */
const WEEKDAY_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']

/**
 * The month, and what it came to.
 *
 * The point of this screen is not the numbers. It is that a month of worship
 * leaves nothing behind by itself — the ticks are wiped every midnight, by
 * design, because a day's worship is that day's — and someone three weeks
 * into keeping a wird has no way of seeing that they are three weeks in. So
 * the days are written down as they go, and this is where they are read back.
 *
 * Everything here is counted from what was actually recorded. There is no
 * score, no grade and no streak-breaking warning: a month with eleven good
 * days is shown as eleven good days, which is eleven more than none.
 */
export default function StatsScreen() {
  const router = useRouter()
  const { colors, radius, typography } = useTokens()
  const { log, tasks, streak } = useDaily()
  const { khatmah } = useQuranStore()

  /** Months back from this one. Zero is the month we are in. */
  const [back, setBack] = useState(0)

  const cursor = useMemo(() => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - back)
    return d
  }, [back])

  const today = dayKey(new Date())

  const month = useMemo(
    () => monthSummary(log, cursor.getFullYear(), cursor.getMonth(), today),
    [log, cursor, today]
  )

  /** What a row is called: its own wording if it is still on the list. */
  const nameOf = (id: string) =>
    tasks.find((t) => t.id === id)?.label
    ?? SUGGESTIONS.find((s) => s.key === id)?.label
    ?? id

  const run = streak()
  const title = `${MONTHS[month.monthIndex]} ${toArabicNum(month.year)}`

  return (
    <SettingsPage title="إحصاءاتك" subtitle="ما مضى من أيامك، شهرًا شهرًا">
      {/* ── Which month ──────────────────────────────────────────────── */}
      <View style={s.switcher}>
        <Arrow
          dir="prev"
          disabled={back >= 13}
          onPress={() => setBack((b) => Math.min(13, b + 1))}
        />
        <Text style={[s.month, { color: colors.textPrimary, fontSize: typography.subtitle }]}>
          {title}
        </Text>
        <Arrow dir="next" disabled={back === 0} onPress={() => setBack((b) => Math.max(0, b - 1))} />
      </View>

      {/* ── The month at a glance ────────────────────────────────────── */}
      <SettingsGroup title="الشهر بالأرقام">
        <View style={s.pad}>
          <View style={s.figures}>
            <Figure
              value={toArabicNum(month.full)}
              of={toArabicNum(month.kept)}
              label="يوم كامل"
            />
            <Divider />
            <Figure value={toArabicNum(month.best)} label="أطول سلسلة" />
            <Divider />
            <Figure value={toArabicNum(month.pages)} label="صفحة" />
            <Divider />
            <Figure value={toArabicNum(month.beads)} label="تسبيحة" />
          </View>
        </View>
        {back === 0 && run > 1 ? (
          <SettingsRow
            icon="flame"
            label="سلسلتك الحالية"
            value={`${toArabicNum(run)} يومًا متتاليًا`}
          />
        ) : null}
      </SettingsGroup>

      {/* ── The grid ─────────────────────────────────────────────────── */}
      <SettingsGroup title="أيام الشهر — اضغط على أي يوم">
        <View style={s.pad}>
          <View style={s.week}>
            {WEEKDAY_SHORT.map((d, i) => (
              <Text key={i} style={[s.weekLabel, { color: colors.textSecondary }]}>
                {d}
              </Text>
            ))}
          </View>

          <View style={s.grid}>
            {Array.from({ length: month.lead }, (_, i) => (
              <View key={'blank' + i} style={s.cell} />
            ))}

            {month.days.map(({ day, key, ratio, future }) => {
              const isToday = key === today
              return (
                <PressableScale
                  key={key}
                  style={s.cell}
                  disabled={future}
                  onPress={() => router.push(`/stats/day?key=${key}` as never)}
                  haptic="Light"
                  scaleTo={0.9}
                >
                  <View
                    style={[
                      s.box,
                      {
                        borderRadius: radius.sm,
                        backgroundColor: future
                          ? 'transparent'
                          : ratio >= 1
                            ? colors.primary
                            : ratio > 0
                              ? alpha(colors.primary, 0.15 + ratio * 0.3)
                              : alpha(colors.textSecondary, 0.08),
                        borderWidth: isToday ? 1.5 : 0,
                        borderColor: colors.secondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.boxNum,
                        {
                          color: ratio >= 1
                            ? colors.textOnPrimary
                            : future
                              ? alpha(colors.textSecondary, 0.4)
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      {toArabicNum(day)}
                    </Text>
                  </View>
                </PressableScale>
              )
            })}
          </View>

          <View style={[s.key, { borderTopColor: colors.separator }]}>
            <Swatch color={colors.primary} label="يوم كامل" />
            <Swatch color={alpha(colors.primary, 0.3)} label="بعضه" />
            <Swatch color={alpha(colors.textSecondary, 0.08)} label="لا شيء" />
          </View>
        </View>
      </SettingsGroup>

      {/* ── Row by row ───────────────────────────────────────────────── */}
      {month.rows.length > 0 ? (
        <SettingsGroup title="ماذا داومتَ عليه">
          {month.rows.map(({ id, ...row }) => {
            const pct = row.asked ? Math.min(1, row.done / row.asked) : 0
            return (
              <View key={id} style={s.taskRow}>
                <Icon name={pct >= 1 ? 'check' : 'repeat'} size={21} color={colors.textPrimary} />
                <View style={s.taskBody}>
                  <View style={s.taskHead}>
                    <Text style={[s.taskName, { color: colors.textPrimary }]} numberOfLines={1}>
                      {nameOf(id)}
                    </Text>
                    <Text style={[s.taskCount, { color: colors.textSecondary }]}>
                      {toArabicNum(row.done)} من {toArabicNum(row.asked)}
                    </Text>
                  </View>
                  <View style={[s.track, { backgroundColor: colors.separator, borderRadius: radius.sm }]}>
                    <View
                      style={[
                        s.fill,
                        {
                          width: `${Math.round(pct * 100)}%`,
                          backgroundColor: pct >= 1 ? colors.success : colors.primary,
                          borderRadius: radius.sm,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            )
          })}
        </SettingsGroup>
      ) : (
        <SettingsGroup>
          <View style={s.pad}>
            <Text style={[s.empty, { color: colors.textSecondary }]}>
              لا شيء مسجّل في هذا الشهر بعد. ابدأ وردك اليوم، وسيُكتب هنا من
              نفسه — يومًا بعد يوم.
            </Text>
          </View>
        </SettingsGroup>
      )}

      {/* The khatmah is the one thing that does not start over each day. */}
      <SettingsGroup title="الختمة">
        <SettingsRow
          icon="book"
          label={`قرأتَ ${toArabicNum(khatmah.pagesRead.length)} صفحة من ٦٠٤`}
          desc="لا تُمسح مع اليوم، بل تُكمَّل."
        />
      </SettingsGroup>
    </SettingsPage>
  )
}

function Arrow({
  dir, disabled, onPress,
}: {
  dir: 'prev' | 'next'
  disabled: boolean
  onPress: () => void
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} disabled={disabled}>
      <View
        style={[
          s.arrow,
          {
            borderColor: colors.borderControl,
            borderRadius: radius.sm,
            opacity: disabled ? 0.35 : 1,
          },
        ]}
      >
        <View style={dir === 'prev' ? s.rotPrev : s.rotNext}>
          <Icon name="chevron" size={15} color={colors.textPrimary} />
        </View>
      </View>
    </PressableScale>
  )
}

function Figure({ value, of, label }: { value: string; of?: string; label: string }) {
  const { colors } = useTokens()
  return (
    <View style={s.figure}>
      <Text style={[s.figureValue, { color: colors.textPrimary }]}>
        {value}
        {of ? <Text style={[s.figureOf, { color: colors.textSecondary }]}>{' / ' + of}</Text> : null}
      </Text>
      <Text style={[s.figureLabel, { color: colors.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

function Divider() {
  const { colors } = useTokens()
  return <View style={[s.divider, { backgroundColor: colors.separator }]} />
}

function Swatch({ color, label }: { color: string; label: string }) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.swatch}>
      <View style={[s.swatchBox, { backgroundColor: color, borderRadius: radius.sm }]} />
      <Text style={[s.swatchText, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  pad: { padding: 16 },

  switcher: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  month: { fontWeight: '800', textAlign: 'center', flex: 1 },
  arrow: {
    width: 34,
    height: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotPrev: { transform: [{ rotate: '90deg' }] },
  rotNext: { transform: [{ rotate: '-90deg' }] },

  figures: { flexDirection: 'row', alignItems: 'center' },
  figure: { flex: 1, alignItems: 'center', gap: 2 },
  figureValue: { fontSize: 20, fontWeight: '800', lineHeight: 26 },
  figureOf: { fontSize: 12, fontWeight: '700' },
  figureLabel: { fontSize: 10, lineHeight: 14 },
  divider: { width: StyleSheet.hairlineWidth, height: 30 },

  week: { flexDirection: 'row', marginBottom: 6 },
  weekLabel: { flex: 1, fontSize: 10, textAlign: 'center', lineHeight: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2 },
  box: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  boxNum: { fontSize: 11, fontWeight: '700' },

  key: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatchBox: { width: 12, height: 12 },
  swatchText: { fontSize: 10, lineHeight: 14 },

  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  taskBody: { flex: 1, gap: 7 },
  taskHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  taskName: { flex: 1, fontSize: 15.5, fontWeight: '600', textAlign: 'left', lineHeight: 18 },
  taskCount: { fontSize: 13, fontWeight: '700', lineHeight: 15 },
  track: { height: 5, overflow: 'hidden' },
  fill: { height: '100%' },

  empty: { fontSize: 13, lineHeight: 22, textAlign: 'left' },
})
