import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import type { BlankItem, Outcome } from '@/games/worlds'
import { CHOICE_MARKS, Choice, Note, QuestionClock, Steps, buzz, useCountdown, useSlip } from './GameKit'

/**
 * «أكمل الفراغ»: an ayah or a hadith with one word taken out, and four to
 * choose from. One answer each; the whole text is shown after it, right or
 * wrong, so the reading is never left with a gap in it.
 */
export function FillBlank({ items, quran, onDone, perQ }: { items: BlankItem[]; quran: boolean; onDone: (o: Outcome) => void; perQ?: number | null }) {
  const [at, setAt] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [correct, setCorrect] = useState(0)
  const slip = useSlip()

  const item = items[at]
  const answered = chosen != null
  const right = chosen === item.answer
  // Out of time counts as a wrong answer: the word is shown, and on.
  const left = useCountdown(perQ, !answered, at, () => { setChosen(''); buzz(false); slip() })

  const choose = (opt: string) => {
    if (answered) return
    setChosen(opt)
    const ok = opt === item.answer
    buzz(ok)
    if (ok) setCorrect((c) => c + 1)
    else slip()
  }

  const next = () => {
    if (at + 1 >= items.length) onDone({ mistakes: items.length - correct, correct, total: items.length })
    else { setAt(at + 1); setChosen(null) }
  }

  const face = quran ? s.quran : s.saying

  return (
    <View style={s.wrap}>
      <Steps at={at} of={items.length} />
      {left != null && perQ ? <QuestionClock left={left} of={perQ} /> : null}
      <EmberCard style={s.card}>
        <Text style={[face, { color: EMBER.text }]}>
          {item.before ? item.before + ' ' : ''}
          <Text style={{ color: answered ? (right ? EMBER.good : EMBER.bad) : EMBER.gold }}>
            {answered ? item.answer : '﹏﹏﹏'}
          </Text>
          {item.after ? ' ' + item.after : ''}
        </Text>
        <Text style={[s.ref, { color: EMBER.muted }]}>{quran ? `﴿ ${item.ref} ﴾` : item.ref}</Text>
        <Note
          text={chosen === '' ? 'الوقت خلص' : !answered ? 'اختار الكلمة الناقصة' : right ? 'إجابة صح' : 'مش هي'}
          tone={!answered ? 'muted' : right ? 'good' : 'bad'}
        />
      </EmberCard>
      <View style={s.options}>
        {item.options.map((opt, i) => (
          <Choice
            key={opt}
            label={opt}
            sub={CHOICE_MARKS[i]}
            onPress={() => choose(opt)}
            disabled={answered}
            mark={!answered ? 'idle' : opt === item.answer ? 'good' : opt === chosen ? 'bad' : 'dim'}
          />
        ))}
      </View>
      {answered ? <EmberButton label={at + 1 >= items.length ? 'النتيجة' : 'التالي'} icon="arrowLeft" kind="white" onPress={next} /> : null}
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  card: { paddingVertical: 24, paddingHorizontal: 18, gap: 12 },
  quran: { fontFamily: 'UthmanicHafs', fontSize: 25, lineHeight: 50, textAlign: 'center' },
  saying: { fontFamily: 'Amiri-Regular', fontSize: 22, lineHeight: 42, textAlign: 'center' },
  ref: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, textAlign: 'center' },
  options: { gap: 10 },
}))
