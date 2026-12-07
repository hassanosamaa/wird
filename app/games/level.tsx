import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { BEIGE, G, GOLD, GOLD_LIGHT, GameButton, GameCard, GameChip, GameHeader, GameScreen, INK } from '@/components/games/GameTheme'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Game } from '@/components/games/RoundView'
import { ClockReport, ScrollLock, SlipContext, StepReport, clockOf, useCountdown } from '@/components/games/GameKit'
import { Icon } from '@/components/Icons'
import { Ionicons } from '@expo/vector-icons'
import { Medal } from '@/components/Medal'
import { GATES, ROAD_LENGTH, TIER_SIZE, dealLevel, gateOf, gradeLevel, levelOpen, roadLevel } from '@/games/road'
import type { Outcome, Round } from '@/games/worlds'
import { useGames } from '@/store/games'
import { syncPoints } from '@/store/points'
import { toArabicNum } from '@/achievements/tracks'
import { gameMedalPounds } from '@/wallet/config'

const TIER = ['', 'برونزية', 'فضية', 'ذهبية']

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
  // Where the game is and its clock, told by the game, shown in the header and the row under it.
  const [step, setStep] = useState<{ at: number; of: number } | null>(null)
  const [qClock, setQClock] = useState<{ left: number; of: number } | null>(null)
  const reportStep = useCallback((at: number, of: number) => setStep((p) => (p?.at === at && p?.of === of ? p : { at, of })), [])
  const reportClock = useCallback((left: number, of: number) => setQClock({ left, of }), [])
  const insets = useSafeAreaInsets()
  // A board being drawn on holds the page still (the word search).
  const [boardHeld, setBoardHeld] = useState(false)
  const usedRef = useRef(0)

  // The time going by, from the start of each try.
  const started = useRef(Date.now())
  const playing = result == null && redo == null
  useEffect(() => { started.current = Date.now() }, [attempt])

  // Reached from a link while still locked: back to the map.
  const locked = !levelOpen(path, level)
  useEffect(() => { if (locked) router.back() }, [locked])

  const finished = useRef(false)
  useEffect(() => { finished.current = false; usedRef.current = 0; setUsed(0); setStep(null); setQClock(null) }, [attempt])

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
  /*
   * The medal is the ten's, not the level's: shown only on the level that
   * closes a ten of the gate, once all ten of them are passed — bronze for
   * the first ten, silver the second, gold the third.
   */
  const tenMedal = (() => {
    if (!result || (level - gate.from + 1) % TIER_SIZE !== 0) return 0
    const t = Math.floor((level - gate.from) / TIER_SIZE)
    const first = gate.from + t * TIER_SIZE
    for (let l = first; l < first + TIER_SIZE; l++) if (!((path[l] ?? 0) > 0)) return 0
    return Math.min(3, t + 1)
  })()
  const left = Math.max(0, tries - used)
  // The clock in the row: the question's own, or the whole game's.
  const clockNow = wholeSecs && wholeLeft != null ? { left: wholeLeft, of: wholeSecs } : qClock

  return (
    <GameScreen right={<GameChip label={`${gate.name} ${toArabicNum(level)}`} icon="pin" />}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[s.body, { paddingTop: insets.top + 118 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEnabled={!boardHeld}
        >
          <GameHeader
            badge={`${r.challenge ? 'تحدّي · ' : ''}المستوى ${toArabicNum(r.step)}`}
            title={r.stage.title}
            how={r.stage.how}
            step={playing ? step : null}
          />

          {result ? (
            <GameCard style={s.result}>
              {tenMedal ? (
                <>
                  <Medal tier={tenMedal} glyph={{ app: 'games' }} ribbon="#B8892B" size={74} />
                  <Text style={s.verdict}>{`الميدالية ال${TIER[tenMedal]}!`}</Text>
                  <Text style={s.detail}>
                    {`خلّصت ${toArabicNum(TIER_SIZE)} مستويات · ${toArabicNum(gameMedalPounds(r.gate + 1, tenMedal))} جنيه في محفظتك`}
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={64} color={GOLD} />
                  <Text style={s.verdict}>أحسنت! خلّصت المستوى</Text>
                </>
              )}
              <Text style={s.detail}>
                {ask
                  ? `${toArabicNum(result.outcome.correct)} من ${toArabicNum(result.outcome.total)} صح`
                  : result.wrong === 0 ? 'من غير ولا غلطة' : `${toArabicNum(result.wrong)} غلطة`}
              </Text>
              <Text style={s.detail}>الوقت: {clockOf(result.secs)}</Text>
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
              <Ionicons name={redo === 'late' ? 'alarm-outline' : 'heart-dislike-outline'} size={40} color={G.bad} />
              <Text style={s.verdict}>{redo === 'late' ? 'الوقت خلص' : 'المحاولات خلصت'}</Text>
              <Text style={s.detail}>الدور بيتعاد من الأول بأسئلة جديدة…</Text>
            </GameCard>
          ) : (
            <>
              {/* The tries left as hearts, one going grey with every slip; the seconds left beside them. */}
              <View style={s.triesRow}>
                <Text style={s.triesTxt}>المحاولات</Text>
                <View style={s.hearts}>
                  {Array.from({ length: tries }, (_, i) => (
                    <Ionicons key={i} name={i < left ? 'heart' : 'heart-outline'} size={tries > 6 ? 17 : 20} color={i < left ? G.bad : G.faint} />
                  ))}
                </View>
                <View style={s.flex} />
                {clockNow ? (
                  <View style={[s.timer, clockNow.left <= 5 && { borderColor: G.bad }]}>
                    <Icon name="timer" size={15} color={clockNow.left <= 5 ? G.bad : INK} />
                    <Text style={[s.timerTxt, clockNow.left <= 5 && { color: G.bad }]}>{toArabicNum(clockNow.left)} ث</Text>
                  </View>
                ) : null}
              </View>
              {clockNow ? (
                <View style={s.track}>
                  <LinearGradient
                    colors={clockNow.left <= 5 ? [G.bad, G.bad] : [GOLD_LIGHT, GOLD]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[s.trackFill, { width: `${Math.max(0, Math.min(100, (clockNow.left / clockNow.of) * 100))}%` }]}
                  />
                </View>
              ) : null}
              <SlipContext.Provider value={slip}>
                <ScrollLock.Provider value={setBoardHeld}>
                <StepReport.Provider value={reportStep}>
                  <ClockReport.Provider value={reportClock}>
                    <Game key={attempt} round={round} quran={r.quran} perQ={ask ? r.perQ : null} onDone={(o) => done(o)} />
                  </ClockReport.Provider>
                </StepReport.Provider>
                </ScrollLock.Provider>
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
  body: { paddingHorizontal: 16, paddingBottom: 56, gap: 16 },
  result: { padding: 22, alignItems: 'center', gap: 8 },
  verdict: { fontSize: 22, fontWeight: '900', color: G.text, textAlign: 'center' },
  detail: { fontSize: 13.5, color: G.muted, textAlign: 'center' },
  triesRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  triesTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, color: G.text },
  hearts: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', flexShrink: 1 },
  timer: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(150,120,70,0.3)',
  },
  timerTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, color: INK },
  track: { height: 6, borderRadius: 3, backgroundColor: BEIGE, overflow: 'hidden', marginTop: -4 },
  trackFill: { height: 6, borderRadius: 3 },
  btns: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
})
