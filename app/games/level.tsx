import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { G, GameButton, GameCard, GameChip, GamePlaque, GameScreen } from '@/components/games/GameTheme'
import { Game } from '@/components/games/RoundView'
import { QuestionClock, SlipContext, clockOf, useCountdown } from '@/components/games/GameKit'
import { Icon } from '@/components/Icons'
import { Medal } from '@/components/Medal'
import { GATES, ROAD_LENGTH, dealLevel, gateOf, gradeLevel, levelOpen, roadLevel } from '@/games/road'
import type { Outcome, Round } from '@/games/worlds'
import { useGames } from '@/store/games'
import { syncPoints } from '@/store/points'
import { toArabicNum } from '@/achievements/tracks'

const TIER = ['', 'برونزي', 'فضي', 'ذهبي']

const triesWord = (n: number) => `${toArabicNum(n)} ${n > 2 && n < 11 ? 'محاولات' : n === 2 ? 'محاولتين' : 'محاولة'}`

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
 * One level: its game, against the clock, with its tries in sight.
 *
 * Every question has its seconds, counting down where the player sees them;
 * a game not asked question by question gets the same seconds for each
 * thing in it, all together. The tries are shown as hearts, one lost with
 * every slip. Lose the last, or let the time run out, and the level starts
 * again from the top with new questions — no «almost», just the round again.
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
  const [result, setResult] = useState<{ tier: number; wrong: number; outcome: Outcome; best: number; secs: number } | null>(null)
  // Why the round is starting over, shown for a moment before it does.
  const [redo, setRedo] = useState<'tries' | 'late' | null>(null)

  const ask = r.stage.kind === 'quiz' || r.stage.kind === 'fillblank'
  // The game as a whole against the clock, when it is not answered question by question.
  const wholeSecs = r.perQ && !ask ? r.perQ * Math.max(1, itemsOf(round)) : null

  // The tries: one more than the slips a medal allows — and, in a quiz, no
  // more than would leave under sixty in a hundred right.
  const total = round.kind === 'quiz' || round.kind === 'fillblank' ? round.items.length : 0
  const maxWrong = ask ? Math.min(r.slips, Math.floor(total * 0.4 + 1e-9)) : r.slips
  const tries = maxWrong + 1
  const [used, setUsed] = useState(0)
  const usedRef = useRef(0)

  // The time going by, from the start of each try.
  const started = useRef(Date.now())
  const playing = result == null && redo == null
  useEffect(() => { started.current = Date.now() }, [attempt])

  // Reached from a link while still locked: back to the map.
  const locked = !levelOpen(path, level)
  useEffect(() => { if (locked) router.back() }, [locked])

  const finished = useRef(false)
  useEffect(() => { finished.current = false; usedRef.current = 0; setUsed(0) }, [attempt])

  // Out of tries or out of time: say so, then deal the round again.
  const restart = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (restart.current) clearTimeout(restart.current) }, [])
  const fail = (why: 'tries' | 'late') => {
    if (finished.current) return
    finished.current = true
    setRedo(why)
    restart.current = setTimeout(() => { setRedo(null); setAttempt((a) => a + 1) }, 1800)
  }
  const failRef = useRef(fail)
  failRef.current = fail

  // Each slip takes a try, there and then. Stable, so the games may hold it.
  const triesRef = useRef(tries)
  triesRef.current = tries
  const slip = useCallback((k = 1) => {
    if (finished.current) return
    usedRef.current += k
    setUsed(usedRef.current)
    if (usedRef.current >= triesRef.current) setTimeout(() => failRef.current('tries'), 700)
  }, [])

  const done = (outcome: Outcome) => {
    if (finished.current) return
    const g = gradeLevel(r, outcome)
    if (g.tier === 0) { fail('tries'); return }
    finished.current = true
    const before = useGames.getState().path?.[level] ?? 0
    recordLevel(level, g.tier)
    // The medals are given now, not a second later, so the next screen already shows them.
    syncPoints()
    setResult({ tier: g.tier, wrong: g.wrong, outcome, best: Math.max(before, g.tier), secs: Math.floor((Date.now() - started.current) / 1000) })
  }
  const again = () => { setResult(null); setAttempt((a) => a + 1) }

  const wholeLeft = useCountdown(wholeSecs, playing, attempt, () => fail('late'))
  const gate = GATES[r.gate]
  const lastOfGate = level === gate.to
  const left = Math.max(0, tries - used)

  return (
    <GameScreen right={<GameChip label={`${gate.name} · ${toArabicNum(r.step)}`} icon={r.challenge ? 'trophy' : undefined} />}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEnabled={round.kind !== 'wordsearch' || !playing}
        >
          <GamePlaque
            title={`${r.challenge ? 'تحدّي ' : ''}المستوى ${toArabicNum(r.step)} · ${r.stage.title}`}
            how={`${r.stage.how} · ${triesWord(tries)} · ${r.perQ ? `${toArabicNum(r.perQ)} ثانية ${ask ? 'للسؤال' : 'لكل حاجة'}` : 'وقت مفتوح'}`}
          />

          {result ? (
            <GameCard style={s.result}>
              <Medal tier={result.tier} glyph={{ app: 'games' }} ribbon="#B8892B" size={74} />
              <Text style={s.verdict}>{`وسام ${TIER[result.tier]}!`}</Text>
              <Text style={s.detail}>
                {ask
                  ? `${toArabicNum(result.outcome.correct)} من ${toArabicNum(result.outcome.total)} صح`
                  : result.wrong === 0 ? 'من غير ولا غلطة' : `${toArabicNum(result.wrong)} غلطة`}
              </Text>
              <Text style={s.detail}>الوقت: {clockOf(result.secs)}</Text>
              {result.tier < 3 ? (
                <Text style={s.detail}>
                  {result.tier === 1 ? 'الفضي: ٨٠٪ أو غلطة واحدة · ' : ''}الذهبي: من غير ولا غلطة
                </Text>
              ) : null}
              <View style={s.btns}>
                {!lastOfGate && level < ROAD_LENGTH ? (
                  <GameButton
                    label="المستوى اللي بعده"
                    icon="arrowLeft"
                    kind="gold"
                    onPress={() => router.replace({ pathname: '/games/level', params: { n: String(level + 1) } } as never)}
                  />
                ) : null}
                {lastOfGate && level < ROAD_LENGTH ? (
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
          ) : redo ? (
            <GameCard style={s.result}>
              <Icon name={redo === 'late' ? 'alarm' : 'heart'} size={40} color={G.bad} />
              <Text style={s.verdict}>{redo === 'late' ? 'الوقت خلص' : 'المحاولات خلصت'}</Text>
              <Text style={s.detail}>الدور بيتعاد من الأول بأسئلة جديدة…</Text>
            </GameCard>
          ) : (
            <>
              {/* The tries left, as hearts; one goes grey with every slip. */}
              <View style={s.triesRow}>
                <Text style={s.triesTxt}>المحاولات {toArabicNum(left)} من {toArabicNum(tries)}</Text>
                <View style={s.hearts}>
                  {Array.from({ length: tries }, (_, i) => (
                    <Icon key={i} name="heart" size={tries > 6 ? 14 : 17} color={i < left ? G.bad : G.faint} />
                  ))}
                </View>
              </View>
              {/* The seconds left for a game timed whole; a quiz shows each question's own. */}
              {wholeSecs && wholeLeft != null ? <QuestionClock left={wholeLeft} of={wholeSecs} /> : null}
              <SlipContext.Provider value={slip}>
                <Game key={attempt} round={round} quran={r.quran} perQ={ask ? r.perQ : null} onDone={(o) => done(o)} />
              </SlipContext.Provider>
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
  verdict: { fontSize: 22, fontWeight: '900', color: G.text, textAlign: 'center' },
  detail: { fontSize: 13.5, color: G.muted, textAlign: 'center' },
  triesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  triesTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13.5, color: G.text },
  hearts: { flexDirection: 'row', gap: 3, flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1 },
  btns: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
})
