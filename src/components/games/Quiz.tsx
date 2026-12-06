import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import type { Outcome, QuizItem } from '@/games/worlds'
import { Choice, QuestionClock, Steps, buzz, useCountdown, useSlip } from './GameKit'

/** Five questions from the app's question bank, each with its explanation after the answer. */
export function Quiz({ items, onDone, perQ }: { items: QuizItem[]; onDone: (o: Outcome) => void; perQ?: number | null }) {
  const [at, setAt] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const slip = useSlip()

  const item = items[at]
  const answered = chosen != null
  // Out of time counts as a wrong answer: the right one is shown, and on.
  const left = useCountdown(perQ, !answered, at, () => { setChosen(-1); buzz(false); slip() })

  const choose = (i: number) => {
    if (answered) return
    setChosen(i)
    const ok = i === item.correct
    buzz(ok)
    if (ok) setCorrect((c) => c + 1)
    else slip()
  }

  const next = () => {
    if (at + 1 >= items.length) onDone({ mistakes: items.length - correct, correct, total: items.length })
    else { setAt(at + 1); setChosen(null) }
  }

  return (
    <View style={s.wrap}>
      <Steps at={at} of={items.length} />
      {left != null && perQ ? <QuestionClock left={left} of={perQ} /> : null}
      <EmberCard style={s.card}>
        <Text style={[s.q, { color: EMBER.text }]}>{item.question}</Text>
      </EmberCard>
      <View style={s.options}>
        {item.options.map((opt, i) => (
          <Choice
            key={i}
            label={opt}
            onPress={() => choose(i)}
            disabled={answered}
            mark={!answered ? 'idle' : i === item.correct ? 'good' : i === chosen ? 'bad' : 'dim'}
          />
        ))}
      </View>
      {chosen === -1 ? <Text style={[s.why, { color: EMBER.bad }]}>الوقت خلص</Text> : null}
      {answered && item.explanation ? (
        <Text style={[s.why, { color: EMBER.muted }]}>{item.explanation}</Text>
      ) : null}
      {answered ? <EmberButton label={at + 1 >= items.length ? 'النتيجة' : 'التالي'} icon="arrowLeft" kind="white" onPress={next} /> : null}
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  card: { paddingVertical: 22, paddingHorizontal: 18 },
  q: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 19, lineHeight: 32, textAlign: 'center' },
  options: { gap: 10 },
  why: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, lineHeight: 24, textAlign: 'center' },
}))
