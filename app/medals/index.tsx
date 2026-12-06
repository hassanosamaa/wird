import React, { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  SegmentedControl, useFogPalette,
} from '@/components/ui'
import { CoverScrollPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { AwardTile } from '@/components/achievements/AwardTile'
import { toArabicNum } from '@/achievements/tracks'
import { pounds } from '@/achievements/format'
import { useAchievements } from '@/store/achievements'
import { syncPoints } from '@/store/points'
import { useTokens } from '@/theme/ThemeProvider'

type Tab = 'mine' | 'give' | 'given'

const TABS = [
  { value: 'mine', label: 'أوسمتي' },
  { value: 'give', label: 'التبرّع' },
  { value: 'given', label: 'اتبرّعت بيها' },
] as const

const COVER = require('../../assets/sadaqah.jpg')

/** Two to a row, the last one alone keeping half the width. */
function Grid({ items }: { items: React.ReactNode[] }) {
  const rows: React.ReactNode[][] = []
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2))
  return (
    <View style={s.grid}>
      {rows.map((r, i) => (
        <View key={i} style={s.row}>
          {r[0]}
          {r[1] ?? <View style={s.flex} />}
        </View>
      ))}
    </View>
  )
}

/**
 * Three tabs, under the sadaqah picture: the medals won as glass
 * cards two to a row, each with why and what it is worth; giving them up for
 * charity; and the ones given, with what they came to.
 */
export default function MedalsScreen() {
  const { FOG_GLASS, ON_FOG, dock } = useFogPalette()
  const params = useLocalSearchParams<{ tab?: Tab }>()
  const [tab, setTab] = useState<Tab>(params.tab === 'give' || params.tab === 'given' ? params.tab : 'mine')
  const { colors, radius } = useTokens()
  const router = useRouter()
  // A proof left unsent from before is undone, its medals back in hand.
  useEffect(() => { syncPoints(); useAchievements.getState().cancelUnsent() }, [])

  const awards = useAchievements((s) => s.awards)
  const donations = useAchievements((s) => s.donations)
  const donate = useAchievements((s) => s.donate)
  const busy = useRef(false)
  const all_ = useMemo(() => Object.values(awards).sort((a, b) => b.at - a.at), [awards])
  const mine = useMemo(() => all_.filter((a) => !a.donation), [all_])
  const givable = useMemo(() => mine.filter((a) => a.pounds > 0), [mine])
  const sent = useMemo(() => new Set(donations.filter((d) => d.sent).map((d) => d.id)), [donations])
  const given = useMemo(() => all_.filter((a) => a.donation && sent.has(a.donation)), [all_, sent])
  const givenPounds = donations.filter((d) => d.sent).reduce((n, d) => n + d.pounds, 0)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const chosen = givable.filter((a) => picked.has(a.id))
  const total = chosen.reduce((n, a) => n + a.pounds, 0)
  const all = givable.length > 0 && chosen.length === givable.length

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

  const page = tab === 'mine' ? (
    mine.length ? (
      <Grid items={mine.map((a) => <View key={a.id} style={s.flex}><AwardTile a={a} /></View>)} />
    ) : (
      <Text style={[s.empty, { color: colors.textSecondary }]}>
        لسه مكسبتش أوسمة.{'\n'}سبّح، اقرا، صلّي وعلّم في وردك، والعب — وكل وسام هتكسبه هيظهر هنا ومعاه السبب.
      </Text>
    )
  ) : tab === 'given' ? (
    <View style={s.give}>
      <View style={[s.sum, { borderColor: colors.primary, borderRadius: radius.xl }]}>
        <Icon name="heart" size={22} color={colors.primary} />
        <View style={s.flex}>
          <Text style={[s.sumBig, { color: colors.primary }]}>{pounds(givenPounds)}</Text>
          <Text style={[s.sumSmall, { color: colors.textSecondary }]}>مجموع تبرّعك من {toArabicNum(given.length)} وسام</Text>
        </View>
      </View>
      {given.length ? (
        <Grid items={given.map((a) => <View key={a.id} style={s.flex}><AwardTile a={a} /></View>)} />
      ) : (
        <Text style={[s.empty, { color: colors.textSecondary }]}>لسه متبرّعتش بأوسمة.</Text>
      )}
    </View>
  ) : (
    <View style={s.give}>
      <Text style={[s.note, { color: colors.textSecondary }]}>
        اختار الأوسمة اللي عايز تتنازل عنها، وقيمتها تروح لأعمال الخير.
      </Text>
      {givable.length ? (
        <PressableScale onPress={() => setPicked(all ? new Set() : new Set(givable.map((a) => a.id)))} haptic="Light" scaleTo={0.98}>
          <View style={[s.selAll, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
            <Box on={all} />
            <Text style={[s.selTxt, { color: colors.textPrimary }]}>اختار الكل</Text>
          </View>
        </PressableScale>
      ) : (
        <Text style={[s.empty, { color: colors.textSecondary }]}>مفيش أوسمة تقدر تتبرّع بقيمتها دلوقتي.</Text>
      )}
      <Grid
        items={givable.map((a) => (
          <PressableScale key={a.id} onPress={() => toggle(a.id)} haptic="Light" scaleTo={0.97} style={s.flex}>
            <AwardTile a={a} on={picked.has(a.id)} corner={<Box on={picked.has(a.id)} />} />
          </PressableScale>
        ))}
      />
      {chosen.length ? <View style={{ height: 80 }} /> : null}
    </View>
  )

  return (
    <View style={s.flex}>
      <CoverScrollPage
        cover={COVER}
        title="أوسمتي"
        meta={mine.length ? `معاك ${toArabicNum(mine.length)} وسام` : 'الصدقة تنمّي الرزق'}
        pinned={<SegmentedControl segments={TABS} selected={tab} onSelect={(v) => { setTab(v); setPicked(new Set()) }} />}
      >
        {page}
      </CoverScrollPage>

      {tab === 'give' && chosen.length ? (
        <View style={[s.dock, { backgroundColor: dock, borderColor: FOG_GLASS.rim, borderRadius: radius.xl }]}>
          <PressableScale onPress={give} haptic="Medium" scaleTo={0.97}>
            <View style={[s.giveBtn, { backgroundColor: FOG_GLASS.onFill, borderColor: FOG_GLASS.onRim, borderWidth: 1, borderRadius: radius.lg }]}>
              <Icon name="heart" size={17} color={colors.primary} />
              <Text style={[s.giveTxt, { color: ON_FOG.text }]}>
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
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  give: { gap: 10 },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderWidth: 1.5 },
  sumBig: { fontSize: 24, fontWeight: '900', textAlign: 'left' },
  sumSmall: { fontSize: 13, marginTop: 2, textAlign: 'left' },
  empty: { fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 30, paddingHorizontal: 12 },
  note: { fontSize: 13, lineHeight: 21, textAlign: 'left' },
  selAll: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1 },
  selTxt: { fontSize: 14.5, fontWeight: '800' },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dock: { position: 'absolute', start: 12, end: 12, bottom: 110, padding: 10, borderWidth: 1 },
  giveBtn: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  giveTxt: { fontSize: 15, fontWeight: '800' },
})

