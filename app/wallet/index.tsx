import React, { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SegmentedControl, useFogPalette } from '@/components/ui'
import { CoverScrollPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { fmt } from '@/achievements/tracks'
import { dateOf } from '@/achievements/format'
import { usePoints, syncPoints } from '@/store/points'
import { useGames } from '@/store/games'
import { totalsOfWallet, toPounds, useWallet } from '@/store/wallet'
import {
  CAT_ICON, CAT_LABEL, DHIKR_CYCLE, DHIKR_REWARD, FAST_POINTS, POINTS_PER_POUND, STREAKS, type WalletCat,
} from '@/wallet/config'
import { CATALOG } from '@/wallet/catalog'
import { confirmBuy } from '@/wallet/buy'
import { readWallet } from '@/wallet/engine'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

type Tab = 'wallet' | 'rewards' | 'log'

const TABS = [
  { value: 'wallet', label: 'رصيدي' },
  { value: 'rewards', label: 'الجوايز' },
  { value: 'log', label: 'السجل' },
] as const

const COVER = require('../../assets/sadaqah.jpg')
const CATS: WalletCat[] = ['adhkar', 'prayer', 'quran', 'fasting', 'games', 'medals']
const pts = (n: number) => `${fmt(n)} نقطة`
const lb = (n: number) => `${fmt(n)} جنيه`

/**
 * «محفظتي»: what has been earned inside Wird and what it can buy inside Wird.
 * The balance and where it came from; the rewards still on their way, each
 * with how far along it is; and everything earned and spent, newest first.
 */
export default function WalletScreen() {
  const [tab, setTab] = useState<Tab>('wallet')
  useEffect(() => { syncPoints() }, [])

  const log = useWallet((s) => s.log)
  const totals = useMemo(() => totalsOfWallet(log), [log])

  const page = tab === 'wallet' ? <Balance totals={totals} />
    : tab === 'rewards' ? <Rewards />
      : <History />

  return (
    <CoverScrollPage
      cover={COVER}
      title="محفظتي"
      meta={`رصيدك ${lb(toPounds(totals.balance))}`}
      pinned={<SegmentedControl segments={TABS} selected={tab} onSelect={setTab} />}
    >
      {page}
    </CoverScrollPage>
  )
}

function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const { FOG_GLASS } = useFogPalette()
  const { radius } = useTokens()
  return (
    <View style={[s.card, { backgroundColor: FOG_GLASS.fill, borderColor: FOG_GLASS.rim, borderRadius: radius.xl }, style]}>
      {children}
    </View>
  )
}

function Heading({ text }: { text: string }) {
  const { ON_FOG } = useFogPalette()
  return <Text style={[s.heading, { color: ON_FOG.text }]}>{text}</Text>
}

function Bar({ pct, done = false }: { pct: number; done?: boolean }) {
  const { colors } = useTokens()
  return (
    <View style={[s.track, { backgroundColor: alpha(colors.primary, 0.16) }]}>
      <View style={[s.fill, { width: `${Math.max(0, Math.min(1, pct)) * 100}%`, backgroundColor: done ? colors.success : colors.primary }]} />
    </View>
  )
}

// ── رصيدي ───────────────────────────────────────────────────────────────

function Balance({ totals }: { totals: ReturnType<typeof totalsOfWallet> }) {
  const { ON_FOG } = useFogPalette()
  const { colors } = useTokens()
  const owned = useWallet((s) => s.owned)
  const router = useRouter()
  return (
    <View style={s.col}>
      <Card style={s.hero}>
        <Text style={[s.heroLabel, { color: ON_FOG.muted }]}>رصيدك</Text>
        <Text style={[s.heroBig, { color: colors.primary }]}>{lb(toPounds(totals.balance))}</Text>
        <Text style={[s.heroPts, { color: ON_FOG.text }]}>{pts(totals.balance)}</Text>
        <Text style={[s.heroNote, { color: ON_FOG.muted }]}>
          كل {fmt(POINTS_PER_POUND)} نقط = جنيه · رصيد جوه ورد بتشتري بيه كتب ومحتوى، مش فلوس تتسحب
        </Text>
        {totals.spent > 0 ? (
          <Text style={[s.heroNote, { color: ON_FOG.muted }]}>
            كسبت {lb(toPounds(totals.earned))} · صرفت {lb(toPounds(totals.spent))}
          </Text>
        ) : null}
      </Card>

      <Heading text="جات منين" />
      <Card style={s.list}>
        {CATS.filter((c) => c !== 'medals' || totals.byCat.medals > 0).map((c, i) => (
          <View key={c} style={[s.catRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: alpha(colors.textSecondary, 0.25) }]}>
            <View style={[s.catIcon, { backgroundColor: alpha(colors.primary, 0.14) }]}>
              <Icon name={CAT_ICON[c]} size={18} color={colors.primary} />
            </View>
            <Text style={[s.catName, { color: ON_FOG.text }]}>{CAT_LABEL[c]}</Text>
            <View style={s.catNums}>
              <Text style={[s.catLb, { color: ON_FOG.text }]}>{lb(toPounds(totals.byCat[c]))}</Text>
              <Text style={[s.catPts, { color: ON_FOG.muted }]}>{pts(totals.byCat[c])}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Heading text="المتجر" />
      {CATALOG.length ? CATALOG.map((item) => {
        const mine = !!owned[item.id]
        return (
          <Card key={item.id} style={s.shopRow}>
            <View style={s.flex}>
              <Text style={[s.shopTitle, { color: ON_FOG.text }]}>{item.title}</Text>
              <Text style={[s.shopDesc, { color: ON_FOG.muted }]}>{item.desc}</Text>
            </View>
            <PressableScale
              onPress={() => confirmBuy(item, () => { if (item.route) router.push(item.route as never) })}
              haptic="Medium"
              scaleTo={0.95}
            >
              <View style={[s.buy, { backgroundColor: mine ? alpha(colors.success, 0.16) : colors.primary }]}>
                <Text style={[s.buyTxt, { color: mine ? colors.success : colors.textOnPrimary }]}>
                  {mine ? 'معاك' : lb(item.price)}
                </Text>
              </View>
            </PressableScale>
          </Card>
        )
      }) : (
        <Card style={s.soon}>
          <Icon name="book" size={22} color={colors.primary} />
          <Text style={[s.soonTxt, { color: ON_FOG.muted }]}>
            قريبًا: كتب ومحتوى جديد تشتريه برصيدك. كل اللي في ورد دلوقتي فاضل مجاني.
          </Text>
        </Card>
      )}
    </View>
  )
}

// ── الجوايز ─────────────────────────────────────────────────────────────

function Rewards() {
  const { ON_FOG } = useFogPalette()
  const { colors } = useTokens()
  const ledger = usePoints((s) => s.ledger)
  const path = useGames((s) => s.path)
  const cursors = useWallet((s) => s.cursors)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const out = useMemo(() => readWallet(), [ledger, path, cursors])

  return (
    <View style={s.col}>
      <Heading text="الجوايز الأسبوعية" />
      {STREAKS.map((rule) => {
        const st = out.streaks.find((x) => x.id === rule.id)
        const run = st?.run ?? 0
        return (
          <Card key={rule.id} style={s.prog}>
            <View style={s.progTop}>
              <View style={s.flex}>
                <Text style={[s.progTitle, { color: ON_FOG.text }]}>{rule.title}</Text>
                <Text style={[s.progHow, { color: ON_FOG.muted }]}>{rule.how}</Text>
              </View>
              <Text style={[s.progPrize, { color: colors.primary }]}>{lb(toPounds(rule.points))}</Text>
            </View>
            <Bar pct={run / rule.days} />
            <Text style={[s.progCount, { color: ON_FOG.muted }]}>
              {fmt(run)} من {fmt(rule.days)} يوم{st?.earned ? ` · خدتها ${fmt(st.earned)} مرة` : ''}
            </Text>
          </Card>
        )
      })}

      <Heading text="الأذكار" />
      <Card style={s.prog}>
        <Text style={[s.progHow, { color: ON_FOG.muted }]}>
          كل {fmt(DHIKR_CYCLE)} مرة من أي ذكر على السبحة = {pts(DHIKR_REWARD)} ({lb(toPounds(DHIKR_REWARD))})، وكل ذكر بيتعد لوحده
        </Text>
        {out.dhikr.length ? out.dhikr.map((d) => {
          const into = d.total % DHIKR_CYCLE
          return (
            <View key={d.id} style={s.dhikr}>
              <View style={s.progTop}>
                <Text style={[s.dhikrName, { color: ON_FOG.text }]} numberOfLines={1}>{d.name}</Text>
                <Text style={[s.progCount, { color: ON_FOG.muted }]}>{fmt(into)} / {fmt(DHIKR_CYCLE)}</Text>
              </View>
              <Bar pct={into / DHIKR_CYCLE} />
            </View>
          )
        }) : (
          <Text style={[s.progCount, { color: ON_FOG.muted }]}>سبّح على السبحة وهتلاقي كل ذكر هنا</Text>
        )}
      </Card>

      <Heading text="الصيام" />
      <Card style={s.prog}>
        <View style={s.progTop}>
          <View style={s.flex}>
            <Text style={[s.progTitle, { color: ON_FOG.text }]}>الاتنين والخميس</Text>
            <Text style={[s.progHow, { color: ON_FOG.muted }]}>علّم «الصيام» في وردك اليوم اللي تصومه</Text>
          </View>
          <Text style={[s.progPrize, { color: colors.primary }]}>{pts(FAST_POINTS)}</Text>
        </View>
        <Text style={[s.progCount, { color: ON_FOG.muted }]}>صمت {fmt(out.fasts)} يوم</Text>
      </Card>

      <Heading text="ميداليات الألعاب" />
      {out.gates.map((g) => (
        <Card key={g.gate} style={s.prog}>
          <Text style={[s.progTitle, { color: ON_FOG.text }]}>{fmt(g.gate)} · {g.name}</Text>
          <View style={s.medals}>
            {g.medals.map((m) => (
              <View
                key={m.medal}
                style={[s.medal, { borderColor: m.won ? colors.primary : alpha(colors.textSecondary, 0.3), backgroundColor: m.won ? alpha(colors.primary, 0.14) : 'transparent' }]}
              >
                <Icon name="medal" size={18} color={m.won ? colors.primary : ON_FOG.muted} />
                <Text style={[s.medalLb, { color: m.won ? colors.primary : ON_FOG.text }]}>{lb(m.pounds)}</Text>
                <Text style={[s.medalCount, { color: ON_FOG.muted }]}>{m.won ? 'خدتها' : `${fmt(m.passed)}/١٠`}</Text>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </View>
  )
}

// ── السجل ───────────────────────────────────────────────────────────────

function History() {
  const { ON_FOG } = useFogPalette()
  const { colors } = useTokens()
  const log = useWallet((s) => s.log)
  if (!log.length) {
    return <Text style={[s.empty, { color: ON_FOG.muted }]}>لسه مفيش حاجة في السجل. أول جايزة هتكسبها هتظهر هنا.</Text>
  }
  return (
    <Card style={s.list}>
      {log.slice(0, 300).map((t, i) => {
        const earn = t.kind === 'earn'
        return (
          <View key={t.key} style={[s.txRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: alpha(colors.textSecondary, 0.25) }]}>
            <View style={[s.catIcon, { backgroundColor: alpha(earn ? colors.primary : colors.textSecondary, 0.14) }]}>
              <Icon name={t.cat === 'shop' ? 'book' : CAT_ICON[t.cat]} size={16} color={earn ? colors.primary : ON_FOG.muted} />
            </View>
            <View style={s.flex}>
              <Text style={[s.txReason, { color: ON_FOG.text }]} numberOfLines={2}>{earn ? t.reason : `اشتريت «${t.reason}»`}</Text>
              <Text style={[s.txDate, { color: ON_FOG.muted }]}>{dateOf(t.at)}</Text>
            </View>
            <Text style={[s.txAmt, { color: earn ? colors.success : ON_FOG.muted }]}>
              {earn ? '+' : '−'}{lb(toPounds(t.points))}
            </Text>
          </View>
        )
      })}
    </Card>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  col: { gap: 10 },
  card: { borderWidth: 1, padding: 16 },
  heading: { fontSize: 17, fontWeight: '800', textAlign: 'left', marginTop: 14, marginBottom: 2 },

  hero: { alignItems: 'center', gap: 4, paddingVertical: 22 },
  heroLabel: { fontSize: 13, fontWeight: '700' },
  heroBig: { fontSize: 36, fontWeight: '900' },
  heroPts: { fontSize: 15, fontWeight: '800' },
  heroNote: { fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 6, paddingHorizontal: 8 },

  list: { paddingVertical: 4 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  catIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  catName: { flex: 1, fontSize: 15, fontWeight: '700', textAlign: 'left' },
  catNums: { alignItems: 'flex-end' },
  catLb: { fontSize: 15, fontWeight: '800' },
  catPts: { fontSize: 11.5, marginTop: 1 },

  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopTitle: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  shopDesc: { fontSize: 12.5, marginTop: 3, textAlign: 'left' },
  buy: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  buyTxt: { fontSize: 14, fontWeight: '800' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  soonTxt: { flex: 1, fontSize: 13, lineHeight: 21, textAlign: 'left' },

  prog: { gap: 10 },
  progTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progTitle: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  progHow: { fontSize: 12.5, lineHeight: 19, marginTop: 2, textAlign: 'left' },
  progPrize: { fontSize: 14, fontWeight: '900' },
  progCount: { fontSize: 12, textAlign: 'left' },
  track: { height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  dhikr: { gap: 6, marginTop: 4 },
  dhikrName: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'left' },

  medals: { flexDirection: 'row', gap: 8 },
  medal: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 10, borderRadius: 14, borderWidth: 1 },
  medalLb: { fontSize: 13.5, fontWeight: '900' },
  medalCount: { fontSize: 11 },

  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  txReason: { fontSize: 14, fontWeight: '700', textAlign: 'left' },
  txDate: { fontSize: 11.5, marginTop: 2, textAlign: 'left' },
  txAmt: { fontSize: 14, fontWeight: '900' },

  empty: { fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 30, paddingHorizontal: 12 },
})
