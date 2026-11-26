import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '@/components/Icons'
import {
  EMBER, EmberScreen, EmberCard, EmberChip, EmberButton, EmberArc,
} from '@/components/EmberTheme'
import { LADDER_LENGTH, SAFE_LEVELS, RANKS } from '@/trivia'
import { useTrivia } from '@/store/trivia'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The landing for the climb — fifteen questions, random every time, harder
 * as they go. In the quiz's own "ember" look: the call to climb in the glow
 * at the top, then the best rank as a gauge, and the ladder itself drawn out.
 */
export default function TriviaHomeScreen() {
  const router = useRouter()
  const bestRank = useTrivia((s) => s.bestRank)
  const played = useTrivia((s) => s.played)
  const start = () => router.push('/trivia/play' as never)

  return (
    <EmberScreen right={<EmberChip label={`${toArabicNum(played ?? 0)} صعود`} icon="trophy" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* ── The call, in the glow ───────────────────────────────────────── */}
        <View style={s.hero}>
          <View style={s.heroBadge}>
            <Icon name="trophy" size={30} color={EMBER.text} />
          </View>
          <Text style={[s.kicker, { color: EMBER.muted }]}>• مسابقة معلومات دينية</Text>
          <Text style={[s.title, { color: EMBER.text }]}>سلّم العلم</Text>
          <Text style={[s.lead, { color: EMBER.muted }]}>
            سؤال عشوائي كل مرة من السيرة والصحابة والغزوات والقرآن والأنبياء. إجابة غلط
            بتنهي الصعود، لكن اللي بعد السؤال {toArabicNum(SAFE_LEVELS[0])} والسؤال{' '}
            {toArabicNum(SAFE_LEVELS[1])} محفوظ.
          </Text>
          <View style={s.meta}>
            <Text style={[s.metaTxt, { color: EMBER.muted }]}>
              {toArabicNum(LADDER_LENGTH)} سؤال
            </Text>
            <View style={[s.metaDot, { backgroundColor: EMBER.faint }]} />
            <Text style={[s.metaTxt, { color: EMBER.muted }]}>٣ وسائل مساعدة</Text>
          </View>
          <EmberButton label="ابدأ الصعود" icon="play" onPress={start} kind="white" style={s.cta} />
        </View>

        {/* ── Best rank, as a gauge ───────────────────────────────────────── */}
        <EmberCard style={s.gaugeCard}>
          <EmberArc pct={bestRank / LADDER_LENGTH}>
            <Text style={[s.score, { color: EMBER.text }]}>
              {toArabicNum(bestRank)}
              <Text style={[s.scoreOf, { color: EMBER.muted }]}>/{toArabicNum(LADDER_LENGTH)}</Text>
            </Text>
            <Text style={[s.scoreLabel, { color: EMBER.muted }]}>أعلى درجة وصلتها</Text>
          </EmberArc>
          <Text style={[s.rank, { color: EMBER.gold }]}>
            {bestRank > 0 ? RANKS[bestRank - 1] : 'لسه مبدأتش — أول صعود مستنيك'}
          </Text>
        </EmberCard>

        {/* ── The ladder, rung by rung ────────────────────────────────────── */}
        <EmberCard>
          <View style={s.ladderHead}>
            <View style={s.ladderIcon}>
              <Icon name="school" size={16} color={EMBER.text} />
            </View>
            <Text style={[s.ladderTitle, { color: EMBER.text }]}>درجات السلّم</Text>
          </View>
          <View style={s.rungs}>
            {Array.from({ length: LADDER_LENGTH }, (_, i) => {
              const reached = i < bestRank
              const safe = SAFE_LEVELS.includes(i + 1)
              return (
                <View
                  key={i}
                  style={[
                    s.rung,
                    {
                      backgroundColor: reached ? '#F3E9E1' : EMBER.card2,
                      borderColor: safe ? EMBER.gold : 'transparent',
                    },
                  ]}
                >
                  <Text style={[s.rungTxt, { color: reached ? '#140E0A' : EMBER.muted }]}>{toArabicNum(i + 1)}</Text>
                </View>
              )
            })}
          </View>
          <View style={s.legend}>
            <Legend color="#F3E9E1" label="وصلتها" />
            <Legend color={EMBER.card2} label="لسه" />
            <Legend color={EMBER.gold} label="محطة أمان" ring />
          </View>
        </EmberCard>
      </ScrollView>
    </EmberScreen>
  )
}

function Legend({ color, label, ring = false }: { color: string; label: string; ring?: boolean }) {
  return (
    <View style={s.legendItem}>
      <View
        style={[
          s.legendSwatch,
          ring ? { borderWidth: 2, borderColor: color } : { backgroundColor: color },
        ]}
      />
      <Text style={[s.legendTxt, { color: EMBER.muted }]}>{label}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 18, paddingBottom: 160, gap: 14 },

  hero: { alignItems: 'center', paddingTop: 10, paddingBottom: 14 },
  heroBadge: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    marginBottom: 18,
  },
  kicker: { fontSize: 12.5, fontWeight: '600' },
  title: { fontSize: 34, fontWeight: '800', marginTop: 6 },
  lead: { fontSize: 13.5, lineHeight: 22, textAlign: 'center', marginTop: 10, paddingHorizontal: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  metaTxt: { fontSize: 12.5, fontWeight: '600' },
  metaDot: { width: 4, height: 4, borderRadius: 2 },
  cta: { marginTop: 20 },

  gaugeCard: { alignItems: 'center', paddingTop: 22 },
  score: { fontSize: 44, fontWeight: '800' },
  scoreOf: { fontSize: 20, fontWeight: '600' },
  scoreLabel: { fontSize: 12.5, marginTop: 2 },
  rank: { fontSize: 15, fontWeight: '800', marginTop: 4, textAlign: 'center' },

  ladderHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  ladderIcon: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  ladderTitle: { fontSize: 15, fontWeight: '700' },
  rungs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rung: {
    width: '17.6%', height: 34, borderRadius: 17, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  rungTxt: { fontSize: 12.5, fontWeight: '800' },
  legend: { flexDirection: 'row', gap: 16, marginTop: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 16, height: 10, borderRadius: 5 },
  legendTxt: { fontSize: 11.5 },
})
