import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Modal, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { EMBER, EmberScreen, EmberCard, EmberChip, EmberButton, EmberShine, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { Medal } from '@/components/Medal'
import { Ionicons } from '@expo/vector-icons'
import {
  LADDER_LENGTH, LEVELS, MEDALS, EXTRA_SECS, newLadder, categoryName, stageOf,
  medalOf, fiftyFifty, audienceVote, friendGuess,
} from '@/trivia'
import { useTrivia } from '@/store/trivia'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

type Phase = 'playing' | 'won' | 'lost'

/** How the question in hand ended: answered right, out of tries, or out of time. */
type Done = 'right' | 'out' | 'late' | null

/** The show's letters for the four answers. */
const LETTERS = ['أ', 'ب', 'ج', 'د']

type Lifeline = 'fifty' | 'audience' | 'friend' | 'time'

const LIFELINES: [Lifeline, string][] = [
  ['fifty', '٥٠:٥٠'],
  ['audience', 'الجمهور'],
  ['friend', 'صديق'],
  ['time', `+${toArabicNum(EXTRA_SECS)} ث`],
]

const NO_HELP: Record<Lifeline, boolean> = { fifty: false, audience: false, friend: false, time: false }

/** The pause between choosing and being told, as on the show. */
const SUSPENSE_MS = 900

/**
 * One level's climb: fifteen questions, a medal at every fifth — bronze,
 * silver, then gold, which wins the level. Every five the clock gets
 * shorter and the tries fewer. A wrong pick with a try left is shut in red
 * and the clock goes on from where it was; the last try gone or the clock
 * run out ends the climb with the last medal passed.
 */
export default function TriviaPlayScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ level?: string }>()
  const level = Math.max(1, Math.min(LEVELS.length, Number(params.level) || 1))
  const record = useTrivia((s) => s.record)
  const open = useTrivia((s) => s.open) ?? 1
  // Whether this climb, won, opened the next level.
  const [opened, setOpened] = useState(false)
  const reach = useTrivia((s) => s.reach)

  const [ladder, setLadder] = useState(newLadder)
  const [index, setIndex] = useState(0)
  const stage = stageOf(index, level)
  const [left, setLeft] = useState(stage.secs)
  // The clock's full length: the stage's seconds, and the extra ones once taken.
  const [clockOf, setClockOf] = useState(stage.secs)
  const [tries, setTries] = useState(stage.tries)
  const [locked, setLocked] = useState<number[]>([])
  const [pending, setPending] = useState<number | null>(null)
  const [done, setDone] = useState<Done>(null)
  const [phase, setPhase] = useState<Phase>('playing')
  const [result, setResult] = useState<{ medal: number; passed: number; why: Done }>({ medal: 0, passed: 0, why: null })
  // Each lifeline once per climb; what it showed belongs to one question only.
  const [used, setUsed] = useState(NO_HELP)
  const [hidden, setHidden] = useState<number[]>([])
  const [votes, setVotes] = useState<number[] | null>(null)
  const [friend, setFriend] = useState<{ index: number; confidence: number } | null>(null)

  const current = ladder[index]
  const ticking = phase === 'playing' && pending === null && done === null
  const low = ticking && left <= 5

  // ── the clock ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ticking) return
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(t)
  }, [ticking, index])

  useEffect(() => {
    if (ticking && left === 0) {
      setDone('late')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    }
  }, [ticking, left])

  // The last five seconds: the clock shakes with every one.
  const shake = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!low) return
    Animated.sequence([
      Animated.timing(shake, { toValue: 4, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -4, duration: 100, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start()
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }, [low, left, shake])

  // ── answering ──────────────────────────────────────────────────────────
  const judge = useCallback((i: number) => {
    setPending(null)
    if (i === current.correctIndex) {
      setDone('right')
      reach(index + 1)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      return
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    setLocked((l) => [...l, i])
    setTries(tries - 1)
    if (tries <= 1) setDone('out')
  }, [current, index, reach, tries])

  const pick = (i: number) => {
    if (!ticking || locked.includes(i) || hidden.includes(i)) return
    setPending(i)
    setTimeout(() => judge(i), SUSPENSE_MS)
  }

  const takeLifeline = (which: Lifeline) => {
    if (used[which] || !ticking) return
    setUsed((u) => ({ ...u, [which]: true }))
    const gone = [...hidden, ...locked]
    if (which === 'fifty') setHidden(fiftyFifty(current, locked))
    if (which === 'audience') setVotes(audienceVote(current, gone))
    if (which === 'friend') setFriend(friendGuess(current, gone))
    if (which === 'time') {
      setLeft((l) => l + EXTRA_SECS)
      setClockOf((o) => Math.max(o, left + EXTRA_SECS))
    }
  }

  const finish = (outcome: Exclude<Phase, 'playing'>, passed: number, why: Done = null) => {
    const medal = medalOf(passed)
    setOpened(medal === 3 && level === open && level < LEVELS.length)
    record(passed, medal, level)
    setResult({ medal, passed, why })
    setPhase(outcome)
  }

  const goTo = (next: number, fresh = ladder) => {
    const st = stageOf(next, level)
    setIndex(next)
    setLeft(st.secs)
    setClockOf(st.secs)
    setTries(st.tries)
    setLocked([])
    setPending(null)
    setDone(null)
    setHidden([])
    setVotes(null)
    setFriend(null)
    if (fresh !== ladder) setLadder(fresh)
  }

  const advance = () => {
    if (done === 'right') {
      if (index + 1 === LADDER_LENGTH) finish('won', LADDER_LENGTH)
      else goTo(index + 1)
      return
    }
    finish('lost', index, done)
  }

  const restart = () => {
    setUsed(NO_HELP)
    setPhase('playing')
    goTo(0, newLadder())
  }

  // The medal just won, when this question was the fifth, tenth or fifteenth.
  const medalHere = done === 'right' ? MEDALS.find((m) => m.at === index + 1) : undefined
  // The medal in hand so far, whatever happens next.
  const kept = medalOf(index + (done === 'right' ? 1 : 0))

  return (
    <EmberScreen right={<EmberChip label={kept ? `معاك ${MEDALS[kept - 1].name}` : 'لسه مفيش وسام'} tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* ── Where, the tries, the clock ─────────────────────────────────── */}
        <View style={s.topRow}>
          <Text style={[s.step, { color: EMBER.muted }]}>
            المستوى {toArabicNum(level)} · سؤال <Text style={{ color: EMBER.text }}>{toArabicNum(index + 1)}</Text> من {toArabicNum(LADDER_LENGTH)} · {stage.name}
          </Text>
          <View style={s.hearts} accessibilityLabel={`باقي ${toArabicNum(tries)} من ${toArabicNum(stage.tries)} محاولة`}>
            {Array.from({ length: stage.tries }, (_, k) => (
              <Ionicons key={k} name={k < tries ? 'heart' : 'heart-outline'} size={16} color={k < tries ? EMBER.bad : EMBER.faint} />
            ))}
          </View>
        </View>
        <Animated.View style={[s.clock, { transform: [{ translateX: shake }] }]}>
          <View style={[s.track, { backgroundColor: EMBER.wash2 }]}>
            <View style={[s.fill, { width: `${Math.min(100, (left / clockOf) * 100)}%`, backgroundColor: low || left === 0 ? EMBER.bad : EMBER.gold }]} />
          </View>
          <Text style={[s.clockTxt, { color: low || left === 0 ? EMBER.bad : EMBER.text }]}>{toArabicNum(left)} ث</Text>
        </Animated.View>

        <View style={s.split}>
          <View style={s.main}>
            {/* ── The question ──────────────────────────────────────────── */}
            <EmberCard style={s.qCard}>
              <EmberChip label={categoryName(current.category)} />
              <Text style={[s.question, { color: EMBER.text }]}>{current.question}</Text>
            </EmberCard>

            {/* ── Help, once each in the whole climb ────────────────────── */}
            <View style={s.lifelines}>
              {LIFELINES.map(([key, label]) => (
                <PressableScale key={key} onPress={() => takeLifeline(key)} disabled={used[key] || !ticking} haptic="Light" scaleTo={0.95} style={s.flex}>
                  <View style={[s.lifeline, { opacity: used[key] ? 0.35 : 1 }]}>
                    <Text
                      style={[s.lifelineTxt, { color: used[key] ? EMBER.muted : EMBER.text, textDecorationLine: used[key] ? 'line-through' : 'none' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {label}
                    </Text>
                  </View>
                </PressableScale>
              ))}
            </View>

            {/* ── The four answers ──────────────────────────────────────── */}
            <View style={s.options}>
              {current.options.map((opt, i) => {
                if (hidden.includes(i)) return <View key={i} style={s.optionGone} />
                const chosen = pending === i
                const good = done !== null && i === current.correctIndex
                const bad = locked.includes(i)
                const bg = good ? 'rgba(123,216,143,0.14)' : bad ? 'rgba(255,97,87,0.14)' : chosen ? 'rgba(232,160,60,0.18)' : EMBER.card
                const edge = good ? EMBER.good : bad ? EMBER.bad : chosen ? EMBER.gold : EMBER.border
                return (
                  <PressableScale key={i} onPress={() => pick(i)} disabled={!ticking || bad} haptic="Light" scaleTo={0.98}>
                    <View style={[s.option, { backgroundColor: bg, borderColor: edge, opacity: done !== null && !good && !bad ? 0.55 : 1 }]}>
                      <EmberShine radius={18} />
                      <View style={[s.letter, { backgroundColor: good ? EMBER.good : bad ? EMBER.bad : chosen ? EMBER.gold : EMBER.card2 }]}>
                        {good ? <Icon name="check" size={13} color="#0C0907" />
                          : bad ? <Icon name="x" size={13} color="#0C0907" />
                            : <Text style={[s.letterTxt, { color: chosen ? '#0C0907' : EMBER.gold }]}>{LETTERS[i]}</Text>}
                      </View>
                      <View style={s.flex}>
                        <Text style={[s.optionTxt, { color: EMBER.text }]}>{opt}</Text>
                        {votes ? (
                          <View style={s.voteRow}>
                            <View style={s.voteTrack}>
                              <View style={[s.voteFill, { width: `${votes[i]}%` }]} />
                            </View>
                            <Text style={[s.votePct, { color: EMBER.muted }]}>{toArabicNum(votes[i])}٪</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </PressableScale>
                )
              })}
            </View>

            {friend && done === null ? (
              <EmberCard style={s.note}>
                <Text style={[s.noteLabel, { color: EMBER.gold }]}>رأي صديق</Text>
                <Text style={[s.noteTxt, { color: EMBER.text }]}>
                  «أنا متأكد {toArabicNum(friend.confidence)}٪ إنها {LETTERS[friend.index]}: {current.options[friend.index]}»
                </Text>
              </EmberCard>
            ) : null}

            {done !== null ? (
              <View style={s.after}>
                <EmberCard style={[s.note, { borderColor: done === 'right' ? 'rgba(123,216,143,0.35)' : 'rgba(255,97,87,0.35)' }]}>
                  <Text style={[s.noteLabel, { color: done === 'right' ? EMBER.good : EMBER.bad }]}>
                    {done === 'right' ? 'إجابة صحيحة' : done === 'late' ? 'الوقت خلص' : 'خلصت محاولاتك'}
                  </Text>
                  {medalHere && medalHere.tier < 3 ? (
                    <View style={s.medalLine}>
                      <Medal tier={medalHere.tier} glyph={{ app: 'trophy' }} size={26} />
                      <Text style={[s.noteTxt, s.flex, { color: EMBER.gold }]}>
                        كسبت الوسام {medalHere.name}، ومحدش ياخده منك حتى لو خسرت بعده
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[s.noteTxt, { color: EMBER.muted }]}>{current.explanation}</Text>
                </EmberCard>
                <EmberButton
                  label={done !== 'right' || index + 1 === LADDER_LENGTH ? 'عرض النتيجة' : 'السؤال التالي'}
                  onPress={advance}
                  kind="gold"
                />
              </View>
            ) : null}
          </View>

          {/* ── The ladder, the last question at the top; a medal at every fifth ── */}
          <View style={s.ladder}>
            {Array.from({ length: LADDER_LENGTH }, (_, k) => {
              const n = LADDER_LENGTH - k
              const i = n - 1
              const here = i === index
              const passed = i < index || (here && done === 'right')
              const medal = MEDALS.find((m) => m.at === n)
              return (
                <View key={n} style={[s.rung, here && { backgroundColor: EMBER.gold }]}>
                  <Text style={[s.rungN, { color: here ? '#0C0907' : passed ? EMBER.text : EMBER.muted, fontWeight: here || medal ? '800' : '600' }]}>
                    {toArabicNum(n)}
                  </Text>
                  {medal ? (
                    <Ionicons name="medal" size={15} color={passed || here ? medal.color : EMBER.faint} />
                  ) : passed ? (
                    <Icon name="check" size={11} color={EMBER.good} />
                  ) : null}
                </View>
              )
            })}
          </View>
        </View>
      </ScrollView>

      {/* ── The end of a climb ──────────────────────────────────────────── */}
      <Modal visible={phase !== 'playing'} transparent animationType="fade">
        <View style={s.overlay}>
          <View style={s.result}>
            <EmberShine radius={30} />
            <Medal tier={result.medal} glyph={{ app: 'trophy' }} size={86} />
            <Text style={[s.resultTitle, { color: EMBER.text }]}>
              {phase === 'won' ? `كسبت المستوى ${toArabicNum(level)}!` : result.why === 'late' ? 'الوقت خلص' : 'خلصت محاولاتك'}
            </Text>
            <Text style={[s.resultScore, { color: result.medal ? MEDALS[result.medal - 1].color : EMBER.muted }]}>
              {result.medal ? `الوسام ${MEDALS[result.medal - 1].name}` : 'من غير وسام المرة دي'}
            </Text>
            <Text style={[s.resultRank, { color: EMBER.muted }]}>
              {phase === 'won' ? `جاوبت الـ${toArabicNum(LADDER_LENGTH)} سؤال كلهم` : `جاوبت ${toArabicNum(result.passed)} من ${toArabicNum(LADDER_LENGTH)} سؤال صح`}
            </Text>
            {opened ? (
              <Text style={[s.resultRank, { color: EMBER.gold }]}>اتفتح المستوى {toArabicNum(level + 1)}: وقت أقل وغلط أغلى</Text>
            ) : phase === 'won' && level === LEVELS.length ? (
              <Text style={[s.resultRank, { color: EMBER.gold }]}>خلّصت كل المستويات!</Text>
            ) : null}
            <View style={s.resultActions}>
              {opened ? (
                <EmberButton label={`المستوى ${toArabicNum(level + 1)}`} onPress={() => router.replace({ pathname: '/trivia/play', params: { level: String(level + 1) } } as never)} kind="white" style={s.flex} />
              ) : (
                <EmberButton label="العب تاني" onPress={restart} kind="white" style={s.flex} />
              )}
              <EmberButton label="رجوع" onPress={() => router.back()} kind="dark" style={s.flex} />
            </View>
          </View>
        </View>
      </Modal>
    </EmberScreen>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 14, paddingBottom: 160, gap: 12 },

  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  step: { fontSize: 13, fontWeight: '700', textAlign: 'left' },
  hearts: { flexDirection: 'row', gap: 4 },

  clock: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  clockTxt: { fontSize: 14, fontWeight: '800', minWidth: 40, textAlign: 'left' },

  split: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  main: { flex: 1, gap: 12 },

  qCard: { gap: 12, paddingVertical: 18 },
  question: { fontSize: 17.5, fontWeight: '700', lineHeight: 29, textAlign: 'left' },

  lifelines: { flexDirection: 'row', gap: 6 },
  lifeline: {
    paddingVertical: 10, paddingHorizontal: 4, borderRadius: 999, alignItems: 'center',
    backgroundColor: E.card2, borderWidth: 1, borderColor: E.border,
  },
  lifelineTxt: { fontSize: 12, fontWeight: '800' },

  options: { gap: 9 },
  optionGone: { height: 52 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 12, overflow: 'hidden',
  },
  letter: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  letterTxt: { fontSize: 14, fontWeight: '800' },
  optionTxt: { fontSize: 14.5, fontWeight: '600', lineHeight: 22, textAlign: 'left' },
  voteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  voteTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: E.wash },
  voteFill: { height: 6, borderRadius: 3, backgroundColor: E.gold },
  votePct: { fontSize: 11, fontWeight: '700', minWidth: 30, textAlign: 'left' },

  note: { padding: 14, gap: 4 },
  noteLabel: { fontSize: 13.5, fontWeight: '800', textAlign: 'left' },
  noteTxt: { fontSize: 13.5, lineHeight: 22, textAlign: 'left' },
  after: { gap: 12 },

  ladder: {
    width: 50, paddingVertical: 6, paddingHorizontal: 4, gap: 2, borderRadius: 14,
    backgroundColor: E.card, borderWidth: 1, borderColor: E.border,
  },
  rung: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 7, height: 21, borderRadius: 8 },
  rungN: { fontSize: 12, textAlign: 'left' },
  medalLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: E.scrim },
  result: {
    width: '100%', maxWidth: 380, alignItems: 'center', padding: 22, paddingTop: 26,
    borderRadius: 30, backgroundColor: E.sheet, borderWidth: 1, borderColor: E.border,
    overflow: 'hidden',
  },
  resultTitle: { fontSize: 20, fontWeight: '800', marginTop: 10 },
  resultScore: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  resultRank: { fontSize: 14, fontWeight: '600', marginTop: 10 },
  resultActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 },
}))
