import React, { useState } from 'react'
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { EMBER, EmberScreen, EmberCard, EmberChip, EmberButton, EmberArc, EmberShine } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import {
  LADDER_LENGTH, SAFE_LEVELS, RANKS, newLadder, guaranteedRank, categoryName,
  fiftyFifty, audienceVote, friendGuess,
} from '@/trivia'
import { useTrivia } from '@/store/trivia'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

type Phase = 'playing' | 'won' | 'lost' | 'walked'

/** The show's letters for the four answers. */
const LETTERS = ['أ', 'ب', 'ج', 'د']

type Lifeline = 'fifty' | 'audience' | 'friend'

/**
 * The climb itself: one question per screen, no going back, a wrong answer
 * ends it — the two rungs in `SAFE_LEVELS` are the only ground that cannot
 * be given back once reached.
 */
export default function TriviaPlayScreen() {
  const router = useRouter()
  const record = useTrivia((s) => s.record)

  const [ladder, setLadder] = useState(newLadder)
  const [levelIndex, setLevelIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [phase, setPhase] = useState<Phase>('playing')
  const [finalRank, setFinalRank] = useState(0)
  // Each lifeline once per climb; what it showed belongs to one question only.
  const [used, setUsed] = useState<Record<Lifeline, boolean>>({ fifty: false, audience: false, friend: false })
  const [hidden, setHidden] = useState<number[]>([])
  const [votes, setVotes] = useState<number[] | null>(null)
  const [friend, setFriend] = useState<{ index: number; sure: boolean } | null>(null)

  const current = ladder[levelIndex]
  const correct = selected !== null && selected === current.correctIndex

  const pick = (i: number) => {
    if (revealed) return
    setSelected(i)
    setRevealed(true)
  }

  const takeLifeline = (which: Lifeline) => {
    if (used[which] || revealed) return
    setUsed((u) => ({ ...u, [which]: true }))
    if (which === 'fifty') setHidden(fiftyFifty(current))
    if (which === 'audience') setVotes(audienceVote(current, hidden))
    if (which === 'friend') setFriend(friendGuess(current, hidden))
  }

  const clearHelp = () => {
    setHidden([])
    setVotes(null)
    setFriend(null)
  }

  const finish = (rank: number, outcome: Exclude<Phase, 'playing'>) => {
    record(rank)
    setFinalRank(rank)
    setPhase(outcome)
  }

  const advance = () => {
    if (correct) {
      if (levelIndex + 1 === LADDER_LENGTH) {
        finish(LADDER_LENGTH, 'won')
      } else {
        setLevelIndex((l) => l + 1)
        setSelected(null)
        setRevealed(false)
        clearHelp()
      }
    } else {
      finish(guaranteedRank(levelIndex), 'lost')
    }
  }

  const restart = () => {
    setLadder(newLadder())
    setLevelIndex(0)
    setSelected(null)
    setRevealed(false)
    setPhase('playing')
    setFinalRank(0)
    setUsed({ fifty: false, audience: false, friend: false })
    clearHelp()
  }

  const rankLabel = finalRank > 0 ? RANKS[finalRank - 1] : 'لم تُحرز رتبة محفوظة بعد'

  return (
    <EmberScreen right={<EmberChip label={RANKS[levelIndex]} tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* ── Where on the ladder ─────────────────────────────────────────── */}
        <Text style={[s.step, { color: EMBER.muted }]}>
          سؤال <Text style={{ color: EMBER.text }}>{toArabicNum(levelIndex + 1)}</Text> من {toArabicNum(LADDER_LENGTH)}
        </Text>
        <View style={s.ladderRow}>
          {ladder.map((_, i) => {
            const passed = i < levelIndex
            const isCurrent = i === levelIndex
            const safe = SAFE_LEVELS.includes(i + 1)
            return (
              <View
                key={i}
                style={[
                  s.rung,
                  {
                    backgroundColor: passed ? '#F3E9E1' : isCurrent ? EMBER.gold : 'rgba(255,255,255,0.1)',
                    borderColor: safe && !isCurrent ? EMBER.gold : 'transparent',
                  },
                  isCurrent && s.rungNow,
                ]}
              />
            )
          })}
        </View>

        {/* ── The question ────────────────────────────────────────────────── */}
        <EmberCard style={s.qCard}>
          <EmberChip label={categoryName(current.category)} />
          <Text style={[s.question, { color: EMBER.text }]}>{current.question}</Text>
        </EmberCard>

        {/* ── Help, once each ─────────────────────────────────────────────── */}
        <View style={s.lifelines}>
          {([
            ['fifty', '٥٠:٥٠'],
            ['audience', 'الجمهور'],
            ['friend', 'صديق'],
          ] as [Lifeline, string][]).map(([key, label]) => {
            const off = used[key] || revealed
            return (
              <PressableScale
                key={key}
                onPress={() => takeLifeline(key)}
                disabled={off}
                haptic="Light"
                scaleTo={0.95}
                style={s.flex}
              >
                <View style={[s.lifeline, { opacity: used[key] ? 0.35 : 1 }]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      s.lifelineTxt,
                      {
                        color: used[key] ? EMBER.muted : EMBER.text,
                        textDecorationLine: used[key] ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              </PressableScale>
            )
          })}
        </View>

        {/* ── The four answers ────────────────────────────────────────────── */}
        <View style={s.options}>
          {current.options.map((opt, i) => {
            if (hidden.includes(i)) return <View key={i} style={s.optionGone} />
            const isSelected = selected === i
            const isAnswer = i === current.correctIndex
            const good = revealed && isAnswer
            const bad = revealed && isSelected && !isAnswer
            return (
              <PressableScale key={i} onPress={() => pick(i)} disabled={revealed} haptic="Light" scaleTo={0.98}>
                <View
                  style={[
                    s.option,
                    {
                      backgroundColor: good ? 'rgba(123,216,143,0.14)' : bad ? 'rgba(255,97,87,0.14)' : EMBER.card,
                      borderColor: good ? EMBER.good : bad ? EMBER.bad : EMBER.border,
                      opacity: revealed && !good && !bad ? 0.55 : 1,
                    },
                  ]}
                >
                  <EmberShine radius={22} />
                  <View
                    style={[
                      s.letter,
                      {
                        backgroundColor: good ? EMBER.good : bad ? EMBER.bad : EMBER.card2,
                      },
                    ]}
                  >
                    {good ? <Icon name="check" size={14} color="#0C0907" />
                      : bad ? <Icon name="x" size={14} color="#0C0907" />
                        : <Text style={[s.letterTxt, { color: EMBER.gold }]}>{LETTERS[i]}</Text>}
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

        {friend && !revealed ? (
          <EmberCard style={s.note}>
            <Text style={[s.noteTxt, { color: EMBER.text }]}>
              صاحبك بيقول: {friend.sure ? 'متأكد إنها' : 'أظن إنها'} «{LETTERS[friend.index]}» — {current.options[friend.index]}
            </Text>
          </EmberCard>
        ) : null}

        {!revealed && levelIndex > 0 ? (
          <EmberButton
            label={`انسحب واحتفظ بـ «${RANKS[levelIndex - 1]}»`}
            onPress={() => finish(levelIndex, 'walked')}
            kind="dark"
          />
        ) : null}

        {revealed ? (
          <View style={s.after}>
            <EmberCard style={[s.note, { borderColor: correct ? 'rgba(123,216,143,0.35)' : 'rgba(255,97,87,0.35)' }]}>
              <Text style={[s.noteLabel, { color: correct ? EMBER.good : EMBER.bad }]}>
                {correct ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}
              </Text>
              <Text style={[s.noteTxt, { color: EMBER.muted }]}>{current.explanation}</Text>
            </EmberCard>
            <EmberButton
              label={!correct || levelIndex + 1 === LADDER_LENGTH ? 'عرض النتيجة' : 'السؤال التالي'}
              onPress={advance}
              kind="gold"
            />
          </View>
        ) : null}
      </ScrollView>

      {/* ── The end of a climb ──────────────────────────────────────────── */}
      <Modal visible={phase !== 'playing'} transparent animationType="fade">
        <View style={s.overlay}>
          <View style={s.result}>
            <EmberShine radius={30} />
            <EmberArc pct={finalRank / LADDER_LENGTH} size={210}>
              <Text style={[s.resultScore, { color: EMBER.text }]}>
                {toArabicNum(finalRank)}
                <Text style={[s.resultOf, { color: EMBER.muted }]}>/{toArabicNum(LADDER_LENGTH)}</Text>
              </Text>
            </EmberArc>
            <Text style={[s.resultTitle, { color: EMBER.text }]}>
              {phase === 'won' ? 'أتممت السلّم كله!' : phase === 'walked' ? 'انسحبت بما معك' : 'انتهى الصعود'}
            </Text>
            <Text style={[s.resultRank, { color: EMBER.gold }]}>{rankLabel}</Text>
            <View style={s.resultActions}>
              <EmberButton label="صعود جديد" onPress={restart} kind="white" style={s.flex} />
              <EmberButton label="رجوع" onPress={() => router.back()} kind="dark" style={s.flex} />
            </View>
          </View>
        </View>
      </Modal>
    </EmberScreen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 18, paddingBottom: 160, gap: 14 },

  step: { fontSize: 13, fontWeight: '700', textAlign: 'left', marginTop: 4 },
  ladderRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  rung: { flex: 1, height: 7, borderRadius: 4, borderWidth: 1.5 },
  rungNow: { height: 11, borderRadius: 6 },

  qCard: { gap: 14, paddingVertical: 22 },
  question: { fontSize: 19, fontWeight: '700', lineHeight: 32, textAlign: 'left' },

  lifelines: { flexDirection: 'row', gap: 8 },
  lifeline: {
    paddingVertical: 11, borderRadius: 999, alignItems: 'center',
    backgroundColor: EMBER.card2, borderWidth: 1, borderColor: EMBER.border,
  },
  lifelineTxt: { fontSize: 13, fontWeight: '800' },

  options: { gap: 10 },
  optionGone: { height: 58 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderWidth: 1, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 14, overflow: 'hidden',
  },
  letter: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  letterTxt: { fontSize: 15, fontWeight: '800' },
  optionTxt: { fontSize: 15, fontWeight: '600', lineHeight: 23, textAlign: 'left' },
  voteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  voteTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  voteFill: { height: 6, borderRadius: 3, backgroundColor: EMBER.gold },
  votePct: { fontSize: 11, fontWeight: '700', minWidth: 32, textAlign: 'left' },

  note: { padding: 16 },
  noteLabel: { fontSize: 13.5, fontWeight: '800', textAlign: 'left', marginBottom: 6 },
  noteTxt: { fontSize: 13.5, lineHeight: 22, textAlign: 'left' },
  after: { gap: 12 },

  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: 'rgba(0,0,0,0.72)' },
  result: {
    width: '100%', maxWidth: 380, alignItems: 'center', padding: 22, paddingTop: 26,
    // Glass over the dimmed page: a little more body than the cards, so it reads on its own.
    borderRadius: 30, backgroundColor: 'rgba(40,28,20,0.72)', borderWidth: 1, borderColor: EMBER.border,
    overflow: 'hidden',
  },
  resultScore: { fontSize: 40, fontWeight: '800' },
  resultOf: { fontSize: 18, fontWeight: '600' },
  resultTitle: { fontSize: 19, fontWeight: '800', marginTop: 4 },
  resultRank: { fontSize: 15, fontWeight: '700', marginTop: 6 },
  resultActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 },
})
