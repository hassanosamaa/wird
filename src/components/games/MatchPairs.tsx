import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import { shuffle, type Outcome } from '@/games/worlds'
import type { Pair } from '@/games/content'
import { CHOICE_MARKS, Choice, Note, buzz, toArabicNum, useSlip } from './GameKit'

/**
 * «صاحب القصة»: a fact on one side, its owner on the other. Tap a fact,
 * then the one it belongs to; a right pair stays joined, a wrong one counts
 * a slip.
 */
export function MatchPairs({ pairs, onDone }: { pairs: Pair[]; onDone: (o: Outcome) => void }) {
  const clues = useMemo(() => shuffle(pairs), [pairs])
  const answers = useMemo(() => shuffle(pairs.map((p) => p.answer)), [pairs])
  const [clue, setClue] = useState<Pair | null>(null)
  const [joined, setJoined] = useState<string[]>([])
  const [bad, setBad] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()
  const [last, setLast] = useState<Pair | null>(null)

  const pickAnswer = (a: string) => {
    if (!clue) return
    const ok = clue.answer === a
    buzz(ok)
    if (!ok) { setBad(a); setMistakes((m) => m + 1); slip(); return }
    setBad(null)
    setLast(clue)
    const now = [...joined, clue.clue]
    setJoined(now)
    setClue(null)
    if (now.length === pairs.length) setTimeout(() => onDone({ mistakes, correct: pairs.length, total: pairs.length }), 600)
  }

  const answerDone = (a: string) => pairs.some((p) => p.answer === a && joined.includes(p.clue))

  return (
    <View style={s.wrap}>
      {/* How many are joined, and what to do next. */}
      <EmberCard style={s.board}>
        <Text style={[s.count, { color: EMBER.text }]}>وصّلت {toArabicNum(joined.length)} من {toArabicNum(pairs.length)}</Text>
        <Note
          text={bad ? 'مش هو، جرّب تاني' : last ? `${last.answer} · ${last.source}` : clue ? 'دلوقتي اختار صاحبها من تحت' : 'اختار وصف من فوق'}
          tone={bad ? 'bad' : last && !clue ? 'good' : 'muted'}
        />
      </EmberCard>
      <View style={s.list}>
        {clues.map((p, i) => (
          <Choice
            key={p.clue}
            label={p.clue}
            sub={CHOICE_MARKS[i] ?? toArabicNum(i + 1)}
            onPress={() => { setClue(p); setBad(null) }}
            disabled={joined.includes(p.clue)}
            mark={joined.includes(p.clue) ? 'good' : clue?.clue === p.clue ? 'picked' : 'idle'}
          />
        ))}
      </View>
      <View style={s.answers}>
        {answers.map((a) => (
          <Choice
            key={a}
            label={a}
            style={s.answer}
            onPress={() => pickAnswer(a)}
            disabled={answerDone(a) || !clue}
            mark={answerDone(a) ? 'dim' : bad === a ? 'bad' : 'idle'}
          />
        ))}
      </View>
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  board: { paddingVertical: 18, paddingHorizontal: 16, gap: 8 },
  count: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, textAlign: 'center' },
  list: { gap: 10 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  answer: { flexGrow: 1, flexBasis: '45%' },
}))
