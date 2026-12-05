import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen, ScreenHeader, SegmentedControl, SurfaceCard } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { TrackMedal } from '@/components/achievements/TrackMedal'
import { useAchievementsView } from '@/achievements/useView'
import { CATEGORIES, MEASURE_NAME, categoryOf, fmt, medalName, toArabicNum, type CategoryId, type Track } from '@/achievements/tracks'
import { dateOf, pounds } from '@/achievements/format'
import { MONTHLY_CAP_POUNDS, POINTS_PER_POUND } from '@/achievements/config'
import { poundsThisMonth, useAchievements, type Award } from '@/store/achievements'
import { syncPoints } from '@/store/points'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

type Tab = 'summary' | 'medals' | 'donate' | 'donated' | 'log'

const TABS = [
  { value: 'summary', label: 'ملخّصي' },
  { value: 'medals', label: 'الأوسمة' },
  { value: 'donate', label: 'التبرّع' },
  { value: 'donated', label: 'تبرّعاتي' },
  { value: 'log', label: 'السجل' },
] as const

/**
 * «أوسمتي وإنجازاتي»: everything about the medals on one page, in five
 * tabs — the summary, every medal by its category, the medals that can be
 * given up for charity, the ones given, and the log of points.
 */
export default function MedalsScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>()
  const [tab, setTab] = useState<Tab>(params.tab ?? 'summary')
  const v = useAchievementsView()
  useEffect(() => { syncPoints() }, [])

  return (
    <Screen>
      <ScreenHeader title="أوسمتي وإنجازاتي" subtitle={`${fmt(v.totals.medals)} وسام · ${fmt(v.totals.balance)} نقطة`} />
      <SegmentedControl segments={TABS} selected={tab} onSelect={setTab} compact style={s.tabs} />
      {tab === 'summary' ? <Summary v={v} go={setTab} />
        : tab === 'medals' ? <AllMedals v={v} />
        : tab === 'donate' ? <Donate v={v} />
        : tab === 'donated' ? <Donated v={v} />
        : <Log v={v} />}
    </Screen>
  )
}

type View_ = ReturnType<typeof useAchievementsView>

// ── ملخّصي ───────────────────────────────────────────────────────────────

function Summary({ v, go }: { v: View_; go: (t: Tab) => void }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const t = v.totals
  const pts = v.tracks.find((x) => x.cat === 'points')!
  const ps = v.stand(pts)
  const pct = ps.next ? Math.min(1, (ps.value - ps.prev) / Math.max(1, ps.next - ps.prev)) : 1
  const latest = Object.values(v.awards).sort((a, b) => b.at - a.at).slice(0, 6)

  const tiles: [string, string][] = [
    ['إجمالي الأوسمة', fmt(t.medals)],
    ['نقاط ورد (رصيدك)', fmt(t.balance)],
    ['برونزي', fmt(t.bronze)],
    ['فضي', fmt(t.silver)],
    ['ذهبي', fmt(t.gold)],
    ['النخبة', fmt(t.elite)],
    ['متاح للتبرّع', pounds(t.available)],
    ['أوسمة اتبرّعت بيها', fmt(t.donatedMedals)],
    ['تبرّعات اتبعت إثباتها', pounds(t.sentPounds)],
    ['متنازل عنها ولسه ماتبعتتش', pounds(t.pendingPounds)],
  ]

  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <SurfaceCard padding={18}>
        <Text style={[s.kicker, { color: colors.textSecondary }]}>كل النقاط اللي كسبتها</Text>
        <Text style={[s.big, { color: colors.textPrimary }]}>{fmt(t.lifetime)} <Text style={[s.bigUnit, { color: colors.primary }]}>نقطة</Text></Text>
        {ps.next ? (
          <>
            <View style={[s.bar, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
              <View style={[s.barFill, { width: `${Math.round(pct * 100)}%`, backgroundColor: colors.primary, borderRadius: radius.full }]} />
            </View>
            <Text style={[s.small, { color: colors.textSecondary }]}>
              باقيلك {fmt(Math.max(0, ps.next - ps.value))} نقطة على «{medalName(pts, ps.won)}»
            </Text>
          </>
        ) : null}
      </SurfaceCard>

      <View style={s.tiles}>
        {tiles.map(([label, value]) => (
          <View key={label} style={[s.tile, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
            <Text style={[s.tileValue, { color: colors.textPrimary }]}>{value}</Text>
            <Text style={[s.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>

      <Row icon="trophy" title="طريق المئة" sub="مراحل الألعاب ومستوياتها وأوسمتها" onPress={() => router.push('/games/road' as never)} />
      <Row icon="heart" title="الأوسمة المتاحة للتبرّع" sub={`${pounds(t.available)} من أوسمتك ممكن تتنازل عنها`} onPress={() => go('donate')} />

      {latest.length ? (
        <>
          <Text style={[s.section, { color: colors.textPrimary }]}>آخر أوسمتك</Text>
          {latest.map((a) => <AwardRow key={a.id} a={a} />)}
        </>
      ) : (
        <Text style={[s.note, { color: colors.textSecondary }]}>لسه مكسبتش أوسمة. سبّح، اقرا، صلّي وعلّم في وردك، والعب، وأول وسام هيظهر هنا.</Text>
      )}

      <SurfaceCard padding={14}>
        <Text style={[s.ruleTitle, { color: colors.textPrimary }]}>إزاي النقاط بتتحوّل لتبرّع</Text>
        <Text style={[s.rule, { color: colors.textSecondary }]}>
          كل وسام ليه نقاط: البرونزي ١٠ والفضي ٢٠ والذهبي ٣٠ والنخبة ٥٠. لو تنازلت عن وسام، قيمته بتتحسب كل {toArabicNum(POINTS_PER_POUND)} نقاط بجنيه، وبيتبرّع بيها لأعمال الخير.
          {'\n'}أوسمة الصيام والصدقة وغضّ البصر من غير قيمة تبرّع، لأنها بتتعلّم باليد والتطبيق مايقدرش يشوفها.
          {'\n'}الحد الأقصى للتبرّع من الجهاز {toArabicNum(MONTHLY_CAP_POUNDS)} جنيه في الشهر.
          {'\n'}أوسمة جامع النقاط بتتحسب من كل النقاط اللي كسبتها طول الوقت، فمش بتخسرها لو اتبرّعت.
        </Text>
      </SurfaceCard>
    </ScrollView>
  )
}

function Row({ icon, title, sub, onPress }: { icon: 'trophy' | 'heart'; title: string; sub: string; onPress: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View style={[s.row, { backgroundColor: colors.surface, borderColor: colors.borderControl, borderRadius: radius.lg }]}>
        <Icon name={icon} size={20} color={colors.primary} />
        <View style={s.flex}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.rowSub, { color: colors.textSecondary }]}>{sub}</Text>
        </View>
        <Icon name="chevron" size={14} color={colors.textSecondary} />
      </View>
    </PressableScale>
  )
}

function AwardRow({ a, right, onPress }: { a: Award; right?: React.ReactNode; onPress?: () => void }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  return (
    <PressableScale onPress={onPress ?? (() => router.push({ pathname: '/medals/track', params: { id: a.track } } as never))} haptic="Light" scaleTo={0.98}>
      <View style={[s.award, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
        <TrackMedal track={a.track} cat={a.cat} step={a.step} size={40} />
        <View style={s.flex}>
          <Text style={[s.awardName, { color: colors.textPrimary }]} numberOfLines={2}>{a.name}</Text>
          <Text style={[s.awardMeta, { color: colors.textSecondary }]}>
            {categoryOf(a.cat).name} · {dateOf(a.at)} · {fmt(a.points)} نقطة{a.pounds ? ` · ${pounds(a.pounds)}` : ''}
            {a.donation ? ' · اتبرّعت بيه' : ''}
          </Text>
        </View>
        {right}
      </View>
    </PressableScale>
  )
}

// ── الأوسمة ──────────────────────────────────────────────────────────────

function AllMedals({ v }: { v: View_ }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const shown = v.tracks.filter((t) => !t.hidden && (cat === 'all' || t.cat === cat))
  const wonIn = (c: CategoryId) => Object.values(v.awards).filter((a) => a.cat === c).length

  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {[{ id: 'all' as const, name: 'الكل' }, ...CATEGORIES].map((c) => {
          const on = cat === c.id
          return (
            <Pressable key={c.id} onPress={() => setCat(c.id)}>
              <View style={[s.chip, { borderColor: on ? colors.primary : colors.borderControl, backgroundColor: on ? alpha(colors.primary, 0.12) : colors.surface, borderRadius: radius.full }]}>
                <Text style={[s.chipTxt, { color: on ? colors.primary : colors.textPrimary }]}>
                  {c.name}{c.id !== 'all' ? ` · ${toArabicNum(wonIn(c.id))}` : ''}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>

      {cat === 'games' || cat === 'all' ? (
        <Row icon="trophy" title="أوسمة مستويات الألعاب" sub="لكل مستوى من المئة ٣ أوسمة" onPress={() => router.push('/games/road' as never)} />
      ) : null}

      {shown.map((t) => <TrackRow key={t.id} t={t} v={v} />)}
    </ScrollView>
  )
}

function TrackRow({ t, v }: { t: Track; v: View_ }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const st = v.stand(t)
  const won = v.byTrack[t.id]?.length ?? 0
  const top = won ? won - 1 : 0
  const pct = st.next ? Math.min(1, (st.value - st.prev) / Math.max(1, st.next - st.prev)) : 1
  return (
    <PressableScale onPress={() => router.push({ pathname: '/medals/track', params: { id: t.id } } as never)} haptic="Light" scaleTo={0.98}>
      <View style={[s.award, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
        <TrackMedal track={t.id} step={top} won={won > 0} size={44} />
        <View style={s.flex}>
          <Text style={[s.awardName, { color: colors.textPrimary }]} numberOfLines={1}>{t.name}</Text>
          <Text style={[s.awardMeta, { color: colors.textSecondary }]}>
            {MEASURE_NAME[t.measure]} · {fmt(st.value)} {t.unit}{st.next ? ` من ${fmt(st.next)}` : ' · وصلت لآخره'}
          </Text>
          <View style={[s.bar, s.barThin, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
            <View style={[s.barFill, s.barThin, { width: `${Math.round(pct * 100)}%`, backgroundColor: colors.success, borderRadius: radius.full }]} />
          </View>
        </View>
        <Text style={[s.count, { color: colors.textSecondary }]}>{toArabicNum(won)}</Text>
      </View>
    </PressableScale>
  )
}

// ── التبرّع ──────────────────────────────────────────────────────────────

function Donate({ v }: { v: View_ }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const donate = useAchievements((s) => s.donate)
  const busy = useRef(false)
  const list = useMemo(
    () => Object.values(v.awards).filter((a) => !a.donation && a.pounds > 0).sort((a, b) => b.at - a.at),
    [v.awards],
  )
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const chosen = list.filter((a) => picked.has(a.id))
  const sumPts = chosen.reduce((n, a) => n + a.points, 0)
  const sumLE = chosen.reduce((n, a) => n + a.pounds, 0)
  const left = Math.max(0, MONTHLY_CAP_POUNDS - poundsThisMonth(v.donations))
  const all = list.length > 0 && chosen.length === list.length

  const toggle = (id: string) => setPicked((p) => {
    const n = new Set(p)
    if (n.has(id)) n.delete(id); else n.add(id)
    return n
  })

  const sell = () => {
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
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: 230 }]} showsVerticalScrollIndicator={false}>
        <Text style={[s.note, { color: colors.textSecondary }]}>
          اختار الأوسمة اللي عايز تتنازل عنها، وقيمتها هتتبرّع لأعمال الخير. الوسام اللي تتنازل عنه بيتنقل لـ«تبرّعاتي» ومابيرجعش. باقيلك الشهر ده {pounds(left)}.
        </Text>
        {list.length ? (
          <PressableScale onPress={() => setPicked(all ? new Set() : new Set(list.map((a) => a.id)))} haptic="Light" scaleTo={0.98}>
            <View style={[s.selAll, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
              <Box on={all} />
              <Text style={[s.rowTitle, { color: colors.textPrimary }]}>اختار الكل · {toArabicNum(list.length)} وسام</Text>
            </View>
          </PressableScale>
        ) : (
          <Text style={[s.note, { color: colors.textSecondary }]}>مفيش أوسمة متاحة للتبرّع دلوقتي.</Text>
        )}
        {list.map((a) => (
          <AwardRow key={a.id} a={a} onPress={() => toggle(a.id)} right={<Box on={picked.has(a.id)} />} />
        ))}
      </ScrollView>

      <View style={[s.dock, { backgroundColor: colors.surfaceSolid, borderColor: colors.borderStrong, borderRadius: radius.xl }]}>
        <Text style={[s.dockLine, { color: colors.textPrimary }]}>
          {toArabicNum(chosen.length)} وسام · {fmt(sumPts)} نقطة · {pounds(sumLE)}
        </Text>
        {sumLE > left ? (
          <Text style={[s.small, { color: colors.error }]}>أكتر من الباقي للشهر ده ({pounds(left)})</Text>
        ) : null}
        <PressableScale onPress={sell} haptic="Medium" scaleTo={0.97} disabled={!chosen.length || sumLE > left}>
          <View style={[s.sellBtn, { backgroundColor: chosen.length && sumLE <= left ? colors.primary : colors.waveTrack, borderRadius: radius.lg }]}>
            <Icon name="heart" size={17} color={colors.textOnPrimary} />
            <Text style={[s.sellTxt, { color: colors.textOnPrimary }]}>بيع الأوسمة المختارة والتبرّع بقيمتها</Text>
          </View>
        </PressableScale>
      </View>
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

// ── تبرّعاتي ─────────────────────────────────────────────────────────────

function Donated({ v }: { v: View_ }) {
  const { colors, radius } = useTokens()
  const router = useRouter()
  const t = v.totals
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <View style={s.tiles}>
        {([
          ['أوسمة اتنازلت عنها', fmt(t.donatedMedals)],
          ['قيمتها كلها', pounds(t.sentPounds + t.pendingPounds)],
          ['اتبعت إثباتها', pounds(t.sentPounds)],
          ['لسه ماتبعتتش', pounds(t.pendingPounds)],
        ] as const).map(([label, value]) => (
          <View key={label} style={[s.tile, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
            <Text style={[s.tileValue, { color: colors.textPrimary }]}>{value}</Text>
            <Text style={[s.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>
      {!v.donations.length ? <Text style={[s.note, { color: colors.textSecondary }]}>لسه ماتبرّعتش بأوسمة.</Text> : null}
      {v.donations.map((d) => (
        <SurfaceCard key={d.id} padding={12}>
          <PressableScale onPress={() => router.push({ pathname: '/medals/donation', params: { id: d.id } } as never)} haptic="Light" scaleTo={0.98}>
            <View style={s.donHead}>
              <View style={s.flex}>
                <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{d.id}</Text>
                <Text style={[s.rowSub, { color: colors.textSecondary }]}>
                  {dateOf(d.at)} · {toArabicNum(d.items.length)} وسام · {fmt(d.points)} نقطة · {pounds(d.pounds)}
                </Text>
              </View>
              <Text style={[s.status, { color: d.sent ? colors.success : colors.primary }]}>{d.sent ? 'اتبعت' : 'ابعت الإثبات'}</Text>
            </View>
          </PressableScale>
          {d.items.map((i) => (
            <View key={i.id} style={[s.donItem, { borderTopColor: colors.border }]}>
              <TrackMedal track={i.track} cat={i.cat} step={i.step} size={30} />
              <View style={s.flex}>
                <Text style={[s.awardName, { color: colors.textPrimary, fontSize: 13.5 }]} numberOfLines={1}>{i.name}</Text>
                <Text style={[s.awardMeta, { color: colors.textSecondary }]}>{categoryOf(i.cat).name} · {fmt(i.points)} نقطة · {pounds(i.pounds)}</Text>
              </View>
            </View>
          ))}
        </SurfaceCard>
      ))}
    </ScrollView>
  )
}

// ── السجل ────────────────────────────────────────────────────────────────

function Log({ v }: { v: View_ }) {
  const { colors, radius } = useTokens()
  const rows = useMemo(() => {
    const out: { key: string; at: number; title: string; sub: string; pts: number }[] = []
    for (const a of Object.values(v.awards)) out.push({ key: a.id, at: a.at, title: a.name, sub: categoryOf(a.cat).name, pts: a.points })
    for (const d of v.donations) out.push({ key: d.id, at: d.at, title: `تنازل عن ${toArabicNum(d.items.length)} وسام للتبرّع`, sub: `${d.id} · ${pounds(d.pounds)}`, pts: -d.points })
    return out.sort((a, b) => b.at - a.at).slice(0, 300)
  }, [v.awards, v.donations])

  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <Text style={[s.note, { color: colors.textSecondary }]}>
        كسبت {fmt(v.totals.lifetime)} نقطة طول الوقت، ورصيدك دلوقتي {fmt(v.totals.balance)}.
      </Text>
      {rows.map((r) => (
        <View key={r.key} style={[s.logRow, { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface }]}>
          <View style={s.flex}>
            <Text style={[s.awardName, { color: colors.textPrimary, fontSize: 13.5 }]} numberOfLines={1}>{r.title}</Text>
            <Text style={[s.awardMeta, { color: colors.textSecondary }]}>{dateOf(r.at)} · {r.sub}</Text>
          </View>
          <Text style={[s.logPts, { color: r.pts >= 0 ? colors.success : colors.error }]}>
            {r.pts >= 0 ? '+' : '−'}{fmt(Math.abs(r.pts))}
          </Text>
        </View>
      ))}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { marginHorizontal: 16, marginBottom: 8 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  kicker: { fontSize: 12, fontWeight: '600', textAlign: 'left' },
  big: { fontSize: 32, fontWeight: '900', textAlign: 'left', marginTop: 2 },
  bigUnit: { fontSize: 16, fontWeight: '800' },
  bar: { height: 8, marginTop: 12, overflow: 'hidden' },
  barThin: { height: 5, marginTop: 6 },
  barFill: { height: 8 },
  small: { fontSize: 12.5, marginTop: 8, textAlign: 'left' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', flexGrow: 1, paddingVertical: 12, paddingHorizontal: 12, borderWidth: 1 },
  tileValue: { fontSize: 19, fontWeight: '900', textAlign: 'left' },
  tileLabel: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  section: { fontSize: 17, fontWeight: '800', textAlign: 'left', marginTop: 6 },
  note: { fontSize: 12.5, lineHeight: 20, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  rowTitle: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  rowSub: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  award: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
  awardName: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  awardMeta: { fontSize: 11.5, marginTop: 2, textAlign: 'left' },
  count: { fontSize: 15, fontWeight: '900', minWidth: 20, textAlign: 'center' },
  ruleTitle: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  rule: { fontSize: 12.5, lineHeight: 21, marginTop: 6, textAlign: 'left' },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, height: 34, justifyContent: 'center', borderWidth: 1 },
  chipTxt: { fontSize: 13, fontWeight: '700' },
  selAll: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dock: { position: 'absolute', start: 12, end: 12, bottom: 110, padding: 12, gap: 8, borderWidth: 1 },
  dockLine: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  sellBtn: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  sellTxt: { fontSize: 14.5, fontWeight: '800' },
  donHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6 },
  status: { fontSize: 12.5, fontWeight: '800' },
  donItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
  logPts: { fontSize: 15, fontWeight: '900' },
})

