import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SettingsPage, SettingsGroup, SettingsRow } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { useDaily, SUGGESTIONS } from '@/store/daily'
import { ratioOf, dayKey } from '@/stats'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

/** "2026-11-16" → a local Date at midnight. */
function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function shift(key: string, by: number): string {
  const d = parseKey(key)
  d.setDate(d.getDate() + by)
  return dayKey(d)
}

/** One day read back: what it asked for, what was done, and how much that came to. */
export default function StatsDayScreen() {
  const { key: raw } = useLocalSearchParams<{ key?: string }>()
  const router = useRouter()
  const { colors, radius } = useTokens()
  const { log, tasks } = useDaily()

  const today = dayKey(new Date())
  const key = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : today
  const date = parseKey(key)
  const entry = log[key]
  const pct = Math.round(ratioOf(entry) * 100)

  const nameOf = (id: string) =>
    tasks.find((t) => t.id === id)?.label
    ?? SUGGESTIONS.find((s) => s.key === id)?.label
    ?? id

  const go = (by: number) => router.setParams({ key: shift(key, by) })
  const isToday = key === today
  const title = `${WEEKDAYS[date.getDay()]} ${toArabicNum(date.getDate())} ${MONTHS[date.getMonth()]}`

  const asked = entry?.asked ?? []
  const done = new Set(entry?.done ?? [])
  const missed = asked.filter((id) => !done.has(id))
  const kept = asked.filter((id) => done.has(id))

  return (
    <SettingsPage
      title={isToday ? 'النهارده' : title}
      subtitle={isToday ? title : toArabicNum(date.getFullYear())}
    >
      <View style={s.switcher}>
        <DayArrow label="اليوم اللي قبله" onPress={() => go(-1)} />
        <DayArrow label="اليوم اللي بعده" onPress={() => go(1)} disabled={isToday} />
      </View>

      {!entry || asked.length === 0 ? (
        <SettingsGroup>
          <View style={s.pad}>
            <Text style={[s.empty, { color: colors.textSecondary }]}>
              مفيش حاجة متسجّلة في اليوم ده.
            </Text>
          </View>
        </SettingsGroup>
      ) : (
        <>
          <SettingsGroup title="اليوم بالأرقام">
            <View style={[s.pad, s.top]}>
              <Text style={[s.pct, { color: pct >= 100 ? colors.success : colors.primary }]}>
                {toArabicNum(pct)}٪
              </Text>
              <Text style={[s.topSub, { color: colors.textSecondary }]}>
                عملت {toArabicNum(kept.length)} من {toArabicNum(asked.length)}
              </Text>
              <View style={[s.track, { backgroundColor: colors.separator, borderRadius: radius.sm }]}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${Math.min(100, pct)}%`,
                      backgroundColor: pct >= 100 ? colors.success : colors.primary,
                      borderRadius: radius.sm,
                    },
                  ]}
                />
              </View>
            </View>
            <SettingsRow icon="book" label="صفحة قرآن" value={toArabicNum(entry.pages)} />
            <SettingsRow icon="beads" label="تسبيحة" value={toArabicNum(entry.beads)} />
          </SettingsGroup>

          {kept.length ? (
            <SettingsGroup title="عملته">
              {kept.map((id) => (
                <SettingsRow key={id} icon="check" iconColor={colors.success} label={nameOf(id)} />
              ))}
            </SettingsGroup>
          ) : null}

          {missed.length ? (
            <SettingsGroup title={isToday ? 'لسه' : 'فاتك'}>
              {missed.map((id) => (
                <SettingsRow key={id} icon="x" iconColor={colors.error} label={nameOf(id)} />
              ))}
            </SettingsGroup>
          ) : null}
        </>
      )}
    </SettingsPage>
  )

  function DayArrow({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
    return (
      <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96} disabled={disabled} style={s.flex}>
        <View
          style={[
            s.arrow,
            { borderColor: colors.borderControl, borderRadius: radius.md, opacity: disabled ? 0.35 : 1 },
          ]}
        >
          <Text style={[s.arrowTxt, { color: colors.textPrimary }]}>{label}</Text>
        </View>
      </PressableScale>
    )
  }
}

const s = StyleSheet.create({
  pad: { padding: 16 },
  flex: { flex: 1 },
  switcher: { flexDirection: 'row', gap: 10, marginTop: 18 },
  arrow: { borderWidth: 1, paddingVertical: 10, alignItems: 'center' },
  arrowTxt: { fontSize: 13, fontWeight: '700' },
  empty: { fontSize: 14, lineHeight: 24, textAlign: 'center' },
  top: { alignItems: 'center', gap: 6 },
  pct: { fontSize: 44, fontWeight: '800' },
  topSub: { fontSize: 14 },
  track: { height: 8, alignSelf: 'stretch', marginTop: 6, overflow: 'hidden' },
  fill: { height: 8 },
})
