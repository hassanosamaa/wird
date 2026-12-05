import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CREAM, GOLD, GOLD_LIGHT, GREEN, GameCard, GameChip, GamePlaque, GameScreen } from '@/components/games/GameTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { BANDS, ROAD_LENGTH, isChallenge, levelOpen } from '@/games/road'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

/** Each medal's metal, for a level's disc: none, bronze, silver, gold. */
const METAL = ['#FFF9EC', '#C98A55', '#C9CED3', '#E8C46E']

/**
 * «طريق المئة»: the hundred levels in five bands of twenty, each a disc that
 * takes the metal of its best medal. A level opens once the one before it is
 * passed; every tenth is a challenge, drawn larger.
 */
export default function RoadScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const path = useGames((s) => s.path) ?? {}
  const passed = Object.values(path).filter((t) => t > 0).length
  const count = (tier: number) => Object.values(path).filter((t) => t === tier).length

  const open = (n: number) => {
    if (!levelOpen(path, n)) {
      showAlert('المستوى مقفول', `عدّي المستوى ${toArabicNum(n - 1)} الأول`)
      return
    }
    router.push({ pathname: '/games/level', params: { n: String(n) } } as never)
  }

  return (
    <GameScreen right={<GameChip label={`${toArabicNum(passed)} من ${toArabicNum(ROAD_LENGTH)}`} icon="trophy" />}>
      <ScrollView contentContainerStyle={[s.body, { paddingTop: insets.top + 120, paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        <GamePlaque title="طريق المئة" how="مية مستوى بيصعبوا كل عشرين. كل مستوى ليه ٣ أوسمة: برونزي وفضي وذهبي" />

        <GameCard style={s.summary}>
          {[['برونزي', 1], ['فضي', 2], ['ذهبي', 3]].map(([name, tier]) => (
            <View key={name} style={s.sumCell}>
              <View style={[s.sumDot, { backgroundColor: METAL[tier as number] }]} />
              <Text style={s.sumNum}>{toArabicNum(count(tier as number))}</Text>
              <Text style={s.sumLbl}>{name}</Text>
            </View>
          ))}
        </GameCard>

        {BANDS.map((b, bi) => {
          const to = BANDS[bi + 1]?.from - 1 || ROAD_LENGTH
          return (
            <GameCard key={b.name} style={s.band}>
              <View style={s.bandHead}>
                <Text style={s.bandName}>{b.name}</Text>
                <Text style={s.bandRange}>المستويات {toArabicNum(b.from)}–{toArabicNum(to)}</Text>
              </View>
              <Text style={s.bandRule}>
                {toArabicNum(b.questions)} أسئلة · {toArabicNum(b.slips)} {b.slips > 2 ? 'غلطات' : 'غلطتين'} مسموح · التحدي كل عشرة أصعب
              </Text>
              <View style={s.grid}>
                {Array.from({ length: to - b.from + 1 }, (_, i) => b.from + i).map((n) => {
                  const tier = path[n] ?? 0
                  const unlocked = levelOpen(path, n)
                  const big = isChallenge(n)
                  return (
                    <PressableScale key={n} onPress={() => open(n)} haptic="Light" scaleTo={0.9} style={s.cell} accessibilityLabel={`المستوى ${n}`}>
                      <View
                        style={[
                          s.disc,
                          big && s.discBig,
                          { backgroundColor: tier ? METAL[tier] : unlocked ? CREAM : 'rgba(31,42,27,0.12)', borderColor: big ? GOLD : unlocked ? GOLD_LIGHT : 'rgba(31,42,27,0.2)' },
                        ]}
                      >
                        {!unlocked ? (
                          <Icon name="lock" size={14} color="rgba(31,42,27,0.4)" />
                        ) : (
                          <Text style={[s.discNum, big && s.discNumBig]}>{toArabicNum(n)}</Text>
                        )}
                      </View>
                      {big ? <Text style={s.challenge}>تحدّي</Text> : null}
                    </PressableScale>
                  )
                })}
              </View>
            </GameCard>
          )
        })}
      </ScrollView>
    </GameScreen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, gap: 14 },
  summary: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14 },
  sumCell: { alignItems: 'center', gap: 2 },
  sumDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: GOLD },
  sumNum: { fontSize: 18, fontWeight: '900', color: '#1F2A1B' },
  sumLbl: { fontSize: 12, color: 'rgba(31,42,27,0.66)', fontWeight: '700' },
  band: { padding: 14, gap: 8 },
  bandHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bandName: { fontSize: 19, fontWeight: '900', color: GREEN },
  bandRange: { fontSize: 12.5, color: 'rgba(31,42,27,0.66)', fontWeight: '700' },
  bandRule: { fontSize: 12, color: 'rgba(31,42,27,0.66)', textAlign: 'left' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginTop: 4 },
  cell: { width: '20%', alignItems: 'center' },
  disc: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  discBig: { width: 50, height: 50, borderRadius: 25, borderWidth: 3 },
  discNum: { fontSize: 15, fontWeight: '900', color: '#1F2A1B' },
  discNumBig: { fontSize: 17 },
  challenge: { fontSize: 10, fontWeight: '800', color: GOLD, marginTop: 2 },
})
