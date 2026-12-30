import React from 'react'
import { StyleSheet, Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  useFogPalette,
} from '@/components/ui'
import { SettingsPage } from '@/components/SettingsGroup'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { getPrayerDay } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePrayerSettings } from '@/store/prayer'
import { TIMED, minuteOf, useTimed, type TimedItem } from '@/timed'
import { toArabicNum } from '@/achievements/tracks'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** 1290 → «١٠:٣٠ م». */
function clock(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const h12 = h % 12 || 12
  return `${toArabicNum(h12)}:${toArabicNum(String(m % 60).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`
}

/**
 * «أوقات الذكر»: the six with an hour of their own. Each can be turned off
 * and moved; the one whose time it is now is lit, and a tap opens it.
 */
export default function TimedScreen() {
  const { ON_FOG } = useFogPalette()
  const router = useRouter()
  const { colors, radius } = useTokens()
  const { city, country, method, tune } = usePrayerSettings()
  const { data: day } = useApi(() => getPrayerDay(city, country, method), [city, country, method, tune])
  const on = useTimed((s) => s.on)
  const at = useTimed((s) => s.at)
  const setOn = useTimed((s) => s.setOn)
  const setAt = useTimed((s) => s.setAt)
  const timings = day?.timings ?? null
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  // Every card glass over the blurred picture, like «إحصاءاتك».
  const glass = useGlass()
  const glassLive = useGlass(colors.primary)

  const row = (t: TimedItem) => {
    // A group (the adhkar after each prayer) is one row: what is set on it is set on all of it.
    const all = t.group ? TIMED.filter((x) => x.group?.id === t.group!.id) : [t]
    const enabled = on[t.id] ?? true
    const offset = at[t.id] ?? t.at
    const minute = t.group ? null : minuteOf(t, timings, offset)
    const fixed = 'fixed' in t.anchor
    const today = !t.days || t.days.includes(now.getDay())
    const live = enabled && today && !t.ramadan && all.some((x) => {
      const m = minuteOf(x, timings, offset)
      return m != null && nowMin >= m && nowMin < m + x.lasts
    })
    const step = fixed ? 30 : 10
    const move = (by: number) => {
      const to = fixed ? (offset + by + 1440) % 1440 : Math.max(-120, Math.min(180, offset + by))
      for (const x of all) setAt(x.id, to)
    }
    const rel = fixed ? '' : offset === 0 ? 'مع الأذان' : offset > 0 ? `بعد الأذان بـ${toArabicNum(offset)} دقيقة` : `قبل الأذان بـ${toArabicNum(-offset)} دقيقة`

    return (
      <View key={t.id} style={[s.card, { borderColor: live ? colors.primary : glass.border, borderRadius: radius.lg }]}>
        <GlassLayers fill={live ? glassLive.fill : glass.fill} shine={glass.shine} r={radius.lg} />
        <PressableScale onPress={() => router.push(t.route as never)} haptic="Light" scaleTo={0.98}>
          <View style={s.head}>
            <View style={[s.icon, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.full }]}>
              <Icon name={t.icon} size={20} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={[s.title, { color: colors.textPrimary }]}>{t.title}</Text>
              <Text style={[s.when, { color: colors.textSecondary }]}>
                {t.group?.when ?? t.when}{minute != null ? ` · ${clock(minute)}` : ''}{live ? ' · وقته دلوقتي' : ''}
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={(v) => { for (const x of all) setOn(x.id, v) }}
              trackColor={{ false: colors.separator, true: colors.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.separator}
            />
          </View>
        </PressableScale>
        {enabled ? (
          <View style={s.timeRow}>
            <PressableScale onPress={() => move(-step)} haptic="Light" scaleTo={0.9} accessibilityLabel="أبدر">
              <View style={[s.step, { borderColor: colors.borderControl, borderRadius: radius.full }]}><Text style={[s.stepTxt, { color: colors.textPrimary }]}>−</Text></View>
            </PressableScale>
            <Text style={[s.timeTxt, { color: colors.textSecondary }]}>{fixed ? clock(offset) : rel}</Text>
            <PressableScale onPress={() => move(step)} haptic="Light" scaleTo={0.9} accessibilityLabel="أأخر">
              <View style={[s.step, { borderColor: colors.borderControl, borderRadius: radius.full }]}><Text style={[s.stepTxt, { color: colors.textPrimary }]}>+</Text></View>
            </PressableScale>
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <SettingsPage title="أوقات الذكر" subtitle="إشعار ثابت لما ييجي وقته">
      <View style={s.body}>
        {TIMED.filter((t) => !t.group || TIMED.find((x) => x.group?.id === t.group!.id) === t).map(row)}
        <Text style={[s.note, { color: ON_FOG.muted }]}>
          الإشعار بيفضل ظاهر لحد ما تضغط عليه وتفتحه، أو لحد ما وقته يعدّي. الكهف يوم الجمعة بس، ودعاء الإفطار في رمضان بس.
        </Text>
      </View>
    </SettingsPage>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 10 },
  card: { padding: 12, borderWidth: 1, gap: 8, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15.5, fontWeight: '800', textAlign: 'left' },
  when: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  step: { width: 34, height: 34, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 18, fontWeight: '800' },
  timeTxt: { fontSize: 13, fontWeight: '700', minWidth: 150, textAlign: 'center' },
  note: { fontSize: 12.5, lineHeight: 20, textAlign: 'left', marginTop: 4 },
})
