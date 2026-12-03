import React from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg'
import { EMBER, EmberCard, EmberChip, EmberScreen, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { WORLDS } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const ISLANDS = require('../../assets/games/islands.jpg')
/** The picture's own proportions (assets/games/islands.jpg). */
const RATIO = 1152 / 1080

/**
 * «رحلة في عالم المعرفة»: the five islands on one picture, each a world of
 * eight stages, and below them the same worlds as a list with how far each
 * has come — plus the question ladder, which lives here now.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const stars = useGames((s) => s.stars)

  const W = width - 32
  const H = W * RATIO
  const totalStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).earned, 0)

  return (
    <EmberScreen right={<EmberChip label={`${toArabicNum(totalStars)} نجمة`} icon="trophy" tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <Text style={[s.kicker, { color: EMBER.muted }]}>• ألعاب تعليمية بدون إنترنت</Text>
          <Text style={[s.title, { color: EMBER.text }]}>رحلة في عالم المعرفة</Text>
          <Text style={[s.lead, { color: EMBER.muted }]}>
            خمس جزر، في كل جزيرة ثماني مراحل. كل مرحلة تنجح فيها تفتح اللي بعدها، وفي آخر كل جزيرة شهادة إنجاز.
          </Text>
        </View>

        {/* The islands: each tap goes to its world. */}
        <View style={[s.mapBox, { width: W, height: H, borderColor: EMBER.border }]}>
          <Image source={ISLANDS} style={{ width: W, height: H }} resizeMode="cover" accessibilityIgnoresInvertColors />
          <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
            {WORLDS.map((w) => {
              const p = worldProgress(stars, w.id)
              const cx = w.at.x * W
              const cy = w.at.y * H
              const pw = Math.max(96, w.name.length * 9 + 28)
              return (
                <G key={w.id} onPress={() => router.push(`/games/${w.id}` as never)}>
                  <Rect x={cx - pw / 2} y={cy - 22} width={pw} height={44} rx={22} fill="rgba(12,9,7,0.72)" stroke={p.done ? '#E8C46E' : 'rgba(255,255,255,0.35)'} strokeWidth={p.done ? 2 : 1} />
                  <SvgText x={cx} y={cy - 3} fontSize={14} fontFamily="IBMPlexSansArabic-SemiBold" fill="#FFFFFF" textAnchor="middle">
                    {w.name}
                  </SvgText>
                  <SvgText x={cx} y={cy + 14} fontSize={11} fontFamily="IBMPlexSansArabic-SemiBold" fill="#E8C46E" textAnchor="middle">
                    {p.done ? 'تمّت ✓' : `${toArabicNum(p.passed)} من ${toArabicNum(p.total)}`}
                  </SvgText>
                </G>
              )
            })}
          </Svg>
        </View>

        <View style={s.list}>
          {WORLDS.map((w) => {
            const p = worldProgress(stars, w.id)
            return (
              <PressableScale key={w.id} onPress={() => router.push(`/games/${w.id}` as never)} haptic="Light" scaleTo={0.98}>
                <EmberCard style={s.world}>
                  <View style={s.worldTop}>
                    <Text style={[s.worldName, { color: EMBER.text }]}>{w.name}</Text>
                    {p.done ? <EmberChip label="الشهادة" icon="trophy" tone="gold" /> : null}
                    <Text style={[s.worldMeta, { color: EMBER.muted }]}>{toArabicNum(p.earned)}/{toArabicNum(p.max)} ★</Text>
                  </View>
                  <View style={[s.track, { backgroundColor: EMBER.wash2 }]}>
                    <View style={[s.fill, { width: `${(p.passed / p.total) * 100}%`, backgroundColor: EMBER.gold }]} />
                  </View>
                </EmberCard>
              </PressableScale>
            )
          })}

          {/* The question ladder: the quiz that used to sit beside the beads. */}
          <PressableScale onPress={() => router.push('/trivia' as never)} haptic="Light" scaleTo={0.98}>
            <EmberCard style={s.ladder}>
              <View style={[s.ladderIcon, { backgroundColor: EMBER.goldSoft }]}>
                <Icon name="trophy" size={22} color={EMBER.gold} />
              </View>
              <View style={s.flex}>
                <Text style={[s.worldName, { color: EMBER.text }]}>سلّم العلم</Text>
                <Text style={[s.worldMeta, { color: EMBER.muted }]}>مسابقة الأسئلة: ١٥ سؤال تصعب كل ما تطلع</Text>
              </View>
              <Icon name="chevron" size={14} color={EMBER.muted} />
            </EmberCard>
          </PressableScale>
        </View>
      </ScrollView>
    </EmberScreen>
  )
}

const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 18 },
  head: { gap: 6, paddingTop: 4 },
  kicker: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12, textAlign: 'left' },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 28, textAlign: 'left' },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, lineHeight: 24, textAlign: 'left' },
  mapBox: { borderRadius: 24, overflow: 'hidden', borderWidth: 1 },
  list: { gap: 10 },
  world: { padding: 16, gap: 10 },
  worldTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  worldName: { flex: 1, fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, textAlign: 'left' },
  worldMeta: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, textAlign: 'left' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 3 },
  ladder: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ladderIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
}))
