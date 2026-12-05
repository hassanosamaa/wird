import React, { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { G, GameButton, GameCard, GameChip, GamePlaque, GameScreen } from '@/components/games/GameTheme'
import { Game } from '@/components/games/RoundView'
import { Medal } from '@/components/Medal'
import { GATES, ROAD_LENGTH, dealLevel, gateOf, gradeLevel, levelOpen, roadLevel } from '@/games/road'
import type { Outcome } from '@/games/worlds'
import { useGames } from '@/store/games'
import { syncPoints } from '@/store/points'
import { LEVEL_POINTS } from '@/achievements/config'
import { toArabicNum } from '@/achievements/tracks'

const TIER = ['', 'برونزي', 'فضي', 'ذهبي']

/** One level of the hundred: its game, then the medal it won and the way on. */
export default function LevelScreen() {
  const router = useRouter()
  const { n } = useLocalSearchParams<{ n: string }>()
  const level = Math.max(1, Math.min(ROAD_LENGTH, Number(n) || 1))
  const r = useMemo(() => roadLevel(level), [level])
  const path = useGames((s) => s.path) ?? {}
  const recordLevel = useGames((s) => s.recordLevel)

  const [attempt, setAttempt] = useState(0)
  const round = useMemo(() => dealLevel(r), [r, attempt])
  const [result, setResult] = useState<{ tier: number; wrong: number; outcome: Outcome; best: number } | null>(null)

  // Reached from a link while still locked: back to the road.
  const locked = !levelOpen(path, level)
  useEffect(() => { if (locked) router.back() }, [locked])

  const done = (outcome: Outcome) => {
    const g = gradeLevel(r, outcome)
    const before = useGames.getState().path?.[level] ?? 0
    if (g.tier > 0) recordLevel(level, g.tier)
    // The medals are given now, not a second later, so the next screen already shows them.
    syncPoints()
    setResult({ tier: g.tier, wrong: g.wrong, outcome, best: Math.max(before, g.tier) })
  }
  const again = () => { setResult(null); setAttempt((a) => a + 1) }
  const ask = r.stage.kind === 'quiz' || r.stage.kind === 'fillblank'

  return (
    <GameScreen right={<GameChip label={`${r.band.name} · ${toArabicNum(level)}`} icon={r.challenge ? 'trophy' : undefined} />}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEnabled={round.kind !== 'wordsearch' || !!result}
        >
          <GamePlaque
            title={`${r.challenge ? 'تحدّي ' : ''}المستوى ${toArabicNum(level)} · ${r.stage.title}`}
            how={`${r.stage.how} · مسموح ${toArabicNum(r.slips)} ${r.slips > 2 ? 'غلطات' : r.slips === 2 ? 'غلطتين' : 'غلطة'}`}
          />

          {result ? (
            <GameCard style={s.result}>
              {result.tier ? (
                <Medal tier={result.tier} glyph={{ app: 'games' }} ribbon="#B8892B" size={74} />
              ) : (
                <View style={s.ring} />
              )}
              <Text style={s.verdict}>
                {result.tier ? `وسام ${TIER[result.tier]}!` : 'قربت، حاول تاني'}
              </Text>
              <Text style={s.detail}>
                {ask
                  ? `${toArabicNum(result.outcome.correct)} من ${toArabicNum(result.outcome.total)} صح`
                  : result.wrong === 0 ? 'من غير ولا غلطة' : `${toArabicNum(result.wrong)} غلطة`}
                {result.tier ? ` · ${toArabicNum(LEVEL_POINTS[result.tier - 1])} نقطة` : ` · المسموح ${toArabicNum(r.slips)} بس ومحتاج ٦٠٪`}
              </Text>
              {result.tier && result.tier < 3 ? (
                <Text style={s.detail}>
                  {result.tier === 1 ? 'الفضي: ٨٠٪ أو غلطة واحدة · ' : ''}الذهبي: من غير ولا غلطة
                </Text>
              ) : null}
              <View style={s.btns}>
                {result.best > 0 && level < ROAD_LENGTH && gateOf(level + 1) === gateOf(level) ? (
                  <GameButton
                    label="المستوى اللي بعده"
                    icon="arrowLeft"
                    kind="gold"
                    onPress={() => router.replace({ pathname: '/games/level', params: { n: String(level + 1) } } as never)}
                  />
                ) : null}
                <GameButton label="العب تاني" icon="repeat" kind="dark" onPress={again} />
                {result.best > 0 && level === GATES[gateOf(level)].to && level < ROAD_LENGTH ? (
                  <GameButton
                    label={`افتح ${GATES[gateOf(level) + 1].name}`}
                    icon="arrowLeft"
                    kind="gold"
                    onPress={() => router.replace('/games' as never)}
                  />
                ) : null}
                <GameButton label={GATES[gateOf(level)].name} icon="map" kind="dark" onPress={() => router.back()} />
              </View>
            </GameCard>
          ) : (
            <Game key={attempt} round={round} quran={r.world.id === 'quran'} onDone={done} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </GameScreen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 70, paddingBottom: 56, gap: 16 },
  result: { padding: 22, alignItems: 'center', gap: 8 },
  ring: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderStyle: 'dashed', borderColor: 'rgba(154,117,38,0.5)' },
  verdict: { fontSize: 22, fontWeight: '900', color: G.text, textAlign: 'center' },
  detail: { fontSize: 13.5, color: G.muted, textAlign: 'center' },
  btns: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
})
