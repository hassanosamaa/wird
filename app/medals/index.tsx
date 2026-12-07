import React, { useEffect, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useFogPalette } from '@/components/ui'
import { CoverScrollPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { AwardTile } from '@/components/achievements/AwardTile'
import { toArabicNum } from '@/achievements/tracks'
import { pounds } from '@/achievements/format'
import { useAchievements } from '@/store/achievements'
import { balanceOf, toPounds, useWallet } from '@/store/wallet'
import { syncPoints } from '@/store/points'
import { useTokens } from '@/theme/ThemeProvider'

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
 * The medals won, as glass cards two to a row, each with why and when. What
 * they were worth went into the wallet; the card on top leads there.
 */
export default function MedalsScreen() {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const { colors, radius } = useTokens()
  const router = useRouter()
  useEffect(() => { syncPoints() }, [])

  const awards = useAchievements((s) => s.awards)
  const log = useWallet((s) => s.log)
  const balance = useMemo(() => balanceOf(log), [log])
  const mine = useMemo(() => Object.values(awards).filter((a) => !a.donation).sort((a, b) => b.at - a.at), [awards])

  return (
    <CoverScrollPage
      cover={COVER}
      title="أوسمتي"
      meta={mine.length ? `معاك ${toArabicNum(mine.length)} وسام` : 'كل خطوة ليها أجر'}
    >
      <PressableScale onPress={() => router.push('/wallet' as never)} haptic="Light" scaleTo={0.98}>
        <View style={[s.wallet, { backgroundColor: FOG_GLASS.fill, borderColor: FOG_GLASS.rim, borderRadius: radius.xl }]}>
          <Icon name="trophy" size={22} color={colors.primary} />
          <View style={s.flex}>
            <Text style={[s.walletBig, { color: ON_FOG.text }]}>محفظتي · {pounds(toPounds(balance))}</Text>
            <Text style={[s.walletSmall, { color: ON_FOG.muted }]}>رصيدك ونقاطك وجوايزك الأسبوعية</Text>
          </View>
          <Icon name="chevron" size={16} color={ON_FOG.muted} />
        </View>
      </PressableScale>
      {mine.length ? (
        <Grid items={mine.map((a) => <View key={a.id} style={s.flex}><AwardTile a={a} /></View>)} />
      ) : (
        <Text style={[s.empty, { color: colors.textSecondary }]}>
          لسه مكسبتش أوسمة.{'\n'}سبّح، اقرا، صلّي وعلّم في وردك، والعب — وكل وسام هتكسبه هيظهر هنا ومعاه السبب.
        </Text>
      )}
    </CoverScrollPage>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderWidth: 1, marginBottom: 14 },
  walletBig: { fontSize: 17, fontWeight: '900', textAlign: 'left' },
  walletSmall: { fontSize: 12.5, marginTop: 2, textAlign: 'left' },
  empty: { fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 30, paddingHorizontal: 12 },
})

