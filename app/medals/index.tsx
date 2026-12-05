import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen, ScreenHeader, SegmentedControl } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { AwardCard } from '@/components/achievements/AwardCard'
import { toArabicNum } from '@/achievements/tracks'
import { dateOf, pounds } from '@/achievements/format'
import { useAchievements } from '@/store/achievements'
import { syncPoints } from '@/store/points'
import { useTokens } from '@/theme/ThemeProvider'

type Tab = 'mine' | 'give'

const TABS = [
  { value: 'mine', label: 'أوسمتي' },
  { value: 'give', label: 'التبرّع' },
] as const

/**
 * Two tabs and no more: the medals won, each with why and what it is worth;
 * and giving them up for charity, with what was given before under it.
 */
export default function MedalsScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>()
  const [tab, setTab] = useState<Tab>(params.tab === 'give' ? 'give' : 'mine')
  useEffect(() => { syncPoints() }, [])

  return (
    <Screen>
      <ScreenHeader title="أوسمتي" />
      <SegmentedControl segments={TABS} selected={tab} onSelect={setTab} style={s.tabs} />
      {tab === 'mine' ? <Mine /> : <Give />}
    </Screen>
  )
}

// ── أوسمتي ───────────────────────────────────────────────────────────────

function Mine() {
  const { colors } = useTokens()
  const awards = useAchievements((s) => s.awards)
  const list = useMemo(() => Object.values(awards).sort((a, b) => b.at - a.at), [awards])

  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      {list.length ? (
        list.map((a) => <AwardCard key={a.id} a={a} />)
      ) : (
        <Text style={[s.empty, { color: colors.textSecondary }]}>
          لسه مكسبتش أوسمة.{'\n'}سبّح، اقرا، صلّي وعلّم في وردك، والعب — وكل وسام هتكسبه هيظهر هنا ومعاه السبب.
        </Text>
      )}
    </ScrollView>
  )
}

// ── التبرّع ──────────────────────────────────────────────────────────────

function Give() {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const awards = useAchievements((s) => s.awards)
  const donations = useAchievements((s) => s.donations)
  const donate = useAchievements((s) => s.donate)
  const busy = useRef(false)
  const list = useMemo(
    () => Object.values(awards).filter((a) => !a.donation && a.pounds > 0).sort((a, b) => b.at - a.at),
    [awards],
  )
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const chosen = list.filter((a) => picked.has(a.id))
  const total = chosen.reduce((n, a) => n + a.pounds, 0)
  const all = list.length > 0 && chosen.length === list.length

  const toggle = (id: string) => setPicked((p) => {
    const n = new Set(p)
    if (n.has(id)) n.delete(id); else n.add(id)
    return n
  })

  const give = () => {
    if (busy.current || !chosen.length) return
    busy.current = true
    const r = donate(chosen.map((a) => a.id))
    if ('error' in r) {
      busy.current = false
      showAlert('مقدرناش نكمّل', r.error)
      return
    }
    setPicked(new Set())
    router.push({ pathname: '/medals/donation', params: { id: r.donation.id } } as never)
    setTimeout(() => { busy.current = false }, 800)
  }

  return (
    <View style={s.flex}>
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: chosen.length ? 220 : 140 }]} showsVerticalScrollIndicator={false}>
        <Text style={[s.note, { color: colors.textSecondary }]}>
          اختار الأوسمة اللي عايز تتنازل عنها، وقيمتها تروح لأعمال الخير.
        </Text>

        {list.length ? (
          <PressableScale onPress={() => setPicked(all ? new Set() : new Set(list.map((a) => a.id)))} haptic="Light" scaleTo={0.98}>
            <View style={[s.selAll, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
              <Box on={all} />
              <Text style={[s.selTxt, { color: colors.textPrimary }]}>اختار الكل</Text>
            </View>
          </PressableScale>
        ) : (
          <Text style={[s.empty, { color: colors.textSecondary }]}>مفيش أوسمة تقدر تتبرّع بقيمتها دلوقتي.</Text>
        )}

        {list.map((a) => (
          <PressableScale key={a.id} onPress={() => toggle(a.id)} haptic="Light" scaleTo={0.98}>
            <AwardCard a={a} right={<Box on={picked.has(a.id)} />} />
          </PressableScale>
        ))}

        {donations.length ? <Text style={[s.section, { color: colors.textPrimary }]}>تبرّعاتك</Text> : null}
        {donations.map((d) => (
          <PressableScale key={d.id} onPress={() => router.push({ pathname: '/medals/donation', params: { id: d.id } } as never)} haptic="Light" scaleTo={0.98}>
            <View style={[s.don, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
              <Icon name="heart" size={18} color={colors.primary} />
              <View style={s.flex}>
                <Text style={[s.donTitle, { color: colors.textPrimary }]}>{toArabicNum(d.items.length)} وسام · {pounds(d.pounds)}</Text>
                <Text style={[s.donMeta, { color: colors.textSecondary }]}>{dateOf(d.at)}</Text>
              </View>
              <Text style={[s.donState, { color: d.sent ? colors.success : colors.primary }]}>{d.sent ? 'اتبعت' : 'ابعت الإثبات'}</Text>
            </View>
          </PressableScale>
        ))}
      </ScrollView>

      {chosen.length ? (
        <View style={[s.dock, { backgroundColor: colors.surfaceSolid, borderColor: colors.borderStrong, borderRadius: radius.xl }]}>
          <PressableScale onPress={give} haptic="Medium" scaleTo={0.97}>
            <View style={[s.giveBtn, { backgroundColor: colors.primary, borderRadius: radius.lg }]}>
              <Icon name="heart" size={17} color={colors.textOnPrimary} />
              <Text style={[s.giveTxt, { color: colors.textOnPrimary }]}>
                تبرّع بـ{pounds(total)} ({toArabicNum(chosen.length)} وسام)
              </Text>
            </View>
          </PressableScale>
        </View>
      ) : null}
    </View>
  )
}

function Box({ on }: { on: boolean }) {
  const { colors } = useTokens()
  return (
    <View style={[s.box, { borderColor: on ? colors.success : colors.borderControl, backgroundColor: on ? colors.success : 'transparent' }]}>
      {on ? <Icon name="check" size={13} color="#FFFFFF" /> : null}
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { marginHorizontal: 16, marginBottom: 10 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  empty: { fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 30, paddingHorizontal: 12 },
  note: { fontSize: 13, lineHeight: 21, textAlign: 'left' },
  section: { fontSize: 17, fontWeight: '800', textAlign: 'left', marginTop: 12 },
  selAll: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1 },
  selTxt: { fontSize: 14.5, fontWeight: '800' },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  don: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderWidth: 1 },
  donTitle: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  donMeta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  donState: { fontSize: 12.5, fontWeight: '800' },
  dock: { position: 'absolute', start: 12, end: 12, bottom: 110, padding: 10, borderWidth: 1 },
  giveBtn: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  giveTxt: { fontSize: 15, fontWeight: '800' },
})

