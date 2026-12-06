import React, { useEffect, useMemo, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { G, GameButton, GameCard, GameChip, GamePlaque, GameScreen } from '@/components/games/GameTheme'
import { Game } from '@/components/games/RoundView'
import { QuestionClock, clockOf, useCountdown } from '@/components/games/GameKit'
import { Medal } from '@/components/Medal'
import { GATES, ROAD_LENGTH, dealLevel, gateOf, gradeLevel, levelOpen, roadLevel } from '@/games/road'
import type { Outcome, Round } from '@/games/worlds'
import { useGames } from '@/store/games'
import { syncPoints } from '@/store/points'
import { levelPoints } from '@/achievements/config'
import { toArabicNum } from '@/achievements/tracks'

const TIER = ['', 'برونزي', 'فضي', 'ذهبي']

const slipsWord = (n: number) => `${toArabicNum(n)} ${n > 2 ? 'غلطات' : n === 2 ? 'غلطتين' : 'غلطة'}`

/** How many things a game that is not answered question by question asks for, to time it whole. */
function itemsOf(round: Round): number {
  switch (round.kind) {
    case 'scramble': case 'wordsearch': return round.words.length
    case 'crossword': return round.clues.length
    case 'match': return round.pairs.length
    case 'map': return round.stories.length
    case 'order': return round.sets.reduce((n, s) => n + Math.ceil(s.items.length / 2), 0)
    default: return 0
  }
}

/**
 * One level: its game, then the medal it won and the way on.
 *
 * In a gate's first ten levels there is no clock, only the time shown going
 * by. After that each question has its seconds — thirty, then twenty — and a
 * question left unanswered counts as wrong; a game not asked question by
 * question gets the same seconds for each thing in it, all together.
 */
export default function LevelScreen() {
  const router = useRouter()
  const { n } = useLocalSearchParams<{ n: string }>()
  const level = Math.max(1, Math.min(ROAD_LENGTH, Number(n) || 1))
  const r = useMemo(() => roadLevel(level), [level])
  const path = useGames((s) => s.path) ?? {}
  const recordLevel = useGames((s) => s.recordLevel)

  const [attempt, setAttempt] = useState(0)
  const round = useMemo(() => dealLevel(r), [r, attempt])
  const [result, setResult] = useState<{ tier: number; wrong: number; outcome: Outcome; best: number; secs: number; late: boolean } | null>(null)

  const ask = r.stage.kind === 'quiz' || r.stage.kind === 'fillblank'
  // The game as a whole against the clock, when it is not answered question by question.
  const wholeSecs = r.perQ && !ask ? r.perQ * Math.max(1, itemsOf(round)) : null

  // The time going by, from the start of each try.
  const started = useRef(Date.now())
  const [secs, setSecs] = useState(0)
  const playing = result == null
  useEffect(() => {
    if (!playing) return
    started.current = Date.now()
    setSecs(0)
    const t = setInterval(() => setSecs(Math.floor((Date.now() - started.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [attempt, playing])

  // Reached from a link while still locked: back to the map.
  const locked = !levelOpen(path, level)
  useEffect(() => { if (locked) router.back() }, [locked])

  const finished = useRef(false)
  useEffect(() => { finished.current = false }, [attempt])

  const done = (outcome: Outcome, late = false) => {
    if (finished.current) return
    finished.current = true
    const g = gradeLevel(r, outcome)
    const before = useGames.getState().path?.[level] ?? 0
    if (g.tier > 0) recordLevel(level, g.tier)
    // The medals are given now, not a second later, so the next screen already shows them.
    syncPoints()
    setResult({ tier: g.tier, wrong: g.wrong, outcome, best: Math.max(before, g.tier), secs: Math.floor((Date.now() - started.current) / 1000), late })
  }
  const again = () => { setResult(null); setAttempt((a) => a + 1) }

  const wholeLeft = useCountdown(wholeSecs, playing, attempt, () => done({ mistakes: r.slips + 1, correct: 0, total: 1 }, true))
  const gate = GATES[r.gate]
  const lastOfGate = level === gate.to

  return (
    <GameScreen right={<GameChip label={`${gate.name} · ${toArabicNum(r.step)}`} icon={r.challenge ? 'trophy' : undefined} />}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEnabled={round.kind !== 'wordsearch' || !!result}
        >
          <GamePlaque
            title={`${r.challenge ? 'تحدّي ' : ''}المستوى ${toArabicNum(r.step)} · ${r.stage.title}`}
            how={`${r.stage.how} · مسموح ${slipsWord(r.slips)} · ${r.perQ ? `${toArabicNum(r.perQ)} ثانية ${ask ? 'للسؤال' : 'لكل حاجة'}` : 'وقت مفتوح'}`}
          />

          {result ? (
            <GameCard style={s.result}>
              {result.tier ? (
                <Medal tier={result.tier} glyph={{ app: 'games' }} ribbon="#B8892B" size={74} />
              ) : (
                <View style={s.ring} />
              )}
              <Text style={s.verdict}>
                {result.tier ? `وسام ${TIER[result.tier]}!` : result.late ? 'الوقت خلص، حاول تاني' : 'قربت، حاول تاني'}
              </Text>
              {result.late ? null : (
                <Text style={s.detail}>
                  {ask
                    ? `${toArabicNum(result.outcome.correct)} من ${toArabicNum(result.outcome.total)} صح`
                    : result.wrong === 0 ? 'من غير ولا غلطة' : `${toArabicNum(result.wrong)} غلطة`}
                  {result.tier ? ` · ${toArabicNum(levelPoints(level)[result.tier - 1])} نقطة` : ` · المسموح ${slipsWord(r.slips)} بس ومحتاج ٦٠٪`}
                </Text>
              )}
              <Text style={s.detail}>الوقت: {clockOf(result.secs)}</Text>
              {result.tier && result.tier < 3 ? (
                <Text style={s.detail}>
                  {result.tier === 1 ? 'الفضي: ٨٠٪ أو غلطة واحدة · ' : ''}الذهبي: من غير ولا غلطة
                </Text>
              ) : null}
              <View style={s.btns}>
                {result.best > 0 && !lastOfGate && level < ROAD_LENGTH ? (
                  <GameButton
                    label="المستوى اللي بعده"
                    icon="arrowLeft"
                    kind="gold"
                    onPress={() => router.replace({ pathname: '/games/level', params: { n: String(level + 1) } } as never)}
                  />
                ) : null}
                {result.best > 0 && lastOfGate && level < ROAD_LENGTH ? (
                  <GameButton
                    label={`افتح ${GATES[gateOf(level) + 1].name}`}
                    icon="arrowLeft"
                    kind="gold"
                    onPress={() => router.replace('/games' as never)}
                  />
                ) : null}
                <GameButton label="العب تاني" icon="repeat" kind="dark" onPress={again} />
                <GameButton label={gate.name} icon="map" kind="dark" onPress={() => router.back()} />
              </View>
            </GameCard>
          ) : (
            <>
              {/* The clock: time going by in the first ten, the seconds left for a game timed whole. */}
              {wholeSecs && wholeLeft != null ? (
                <QuestionClock left={wholeLeft} of={wholeSecs} />
              ) : !r.perQ ? (
                <Text style={s.watch}>⏱ {clockOf(secs)}</Text>
              ) : null}
              <Game key={attempt} round={round} quran={r.quran} perQ={ask ? r.perQ : null} onDone={(o) => done(o)} />
            </>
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
  watch: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 15, color: G.text, textAlign: 'center' },
  btns: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
})
