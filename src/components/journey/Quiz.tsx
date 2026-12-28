import React, { useState } from 'react'
import { Body, Btn, Choice, Pane, Reveal, Small, Steps, Title } from '@/components/journey/kit'
import { Quote } from '@/components/journey/SourceBlock'
import type { StageQuestion } from '@/journey/data/stages'
import { toArabicNum } from '@/memorizeMap'

/** A stage's questions, one at a time, each answered with its evidence. `onEnd` gets how many were right. */
export function Quiz({ questions, pass, onEnd }: { questions: StageQuestion[]; pass: number; onEnd: (right: number) => void }) {
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const q = questions[at]

  if (!q) {
    return (
      <Pane>
        <Title>{toArabicNum(right)} من {toArabicNum(questions.length)}</Title>
        <Body>{right >= pass ? 'ما شاء الله، عدّيت الأسئلة.' : `محتاج ${toArabicNum(pass)} إجابات صح. اقرا الأدلة تاني وجرّب.`}</Body>
        <Btn label="جاوب من الأول" icon="repeat" onPress={() => { setAt(0); setPicked(null); setRight(0) }} />
      </Pane>
    )
  }
  const pick = (i: number) => {
    setPicked(i)
    if (i === q.right) setRight((n) => n + 1)
  }
  const next = () => {
    if (at === questions.length - 1) onEnd(right)
    setAt(at + 1)
    setPicked(null)
  }
  return (
    <Pane>
      <Steps done={at} all={questions.length} />
      <Small>سؤال {toArabicNum(at + 1)} من {toArabicNum(questions.length)}</Small>
      <Title>{q.q}</Title>
      {q.options.map((o, i) => (
        <Choice
          key={i}
          label={o}
          disabled={picked != null}
          mark={picked == null ? undefined : i === q.right ? 'right' : i === picked ? 'wrong' : undefined}
          onPress={() => pick(i)}
        />
      ))}
      {picked != null ? (
        <Reveal>
          <Body>{q.why}</Body>
          {q.ref ? <Quote at={q.ref} /> : null}
          <Btn label={at === questions.length - 1 ? 'شوف النتيجة' : 'السؤال اللي بعده'} onPress={next} />
        </Reveal>
      ) : null}
    </Pane>
  )
}
