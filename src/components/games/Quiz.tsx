import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import type { Outcome, QuizItem } from '@/games/worlds'
import { CHOICE_MARKS, Choice, Note, QuestionClock, Steps, buzz, useCountdown, useSlip } from './GameKit'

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
      {/* The question on its card, and under it what to do — or what just happened. */}
      <EmberCard style={s.card}>
        <Text style={[s.q, { color: EMBER.text }]}>{item.question}</Text>
        <Note
          text={chosen === -1 ? 'الوقت خلص' : !answered ? 'اختار الإجابة الصح' : chosen === item.correct ? 'إجابة صح' : 'مش هي'}
          tone={!answered ? 'muted' : chosen === item.correct ? 'good' : 'bad'}
        />
      </EmberCard>
      <View style={s.options}>
        {item.options.map((opt, i) => (
          <Choice
            key={i}
            label={opt}
            sub={CHOICE_MARKS[i]}
            onPress={() => choose(i)}
            disabled={answered}
            mark={!answered ? 'idle' : i === item.correct ? 'good' : i === chosen ? 'bad' : 'dim'}
          />
        ))}
      </View>
      {answered && item.explanation ? (
        <EmberCard style={s.why}>
          <Text style={[s.whyTxt, { color: EMBER.muted }]}>{item.explanation}</Text>
        </EmberCard>
      ) : null}
      {answered ? <EmberButton label={at + 1 >= items.length ? 'النتيجة' : 'التالي'} icon="arrowLeft" kind="white" onPress={next} /> : null}
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  card: { paddingVertical: 24, paddingHorizontal: 18, gap: 12 },
  q: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 20, lineHeight: 34, textAlign: 'center' },
  options: { gap: 10 },
  why: { paddingVertical: 14, paddingHorizontal: 16 },
  whyTxt: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, lineHeight: 24, textAlign: 'center' },
}))
