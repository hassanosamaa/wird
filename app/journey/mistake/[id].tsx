import React, { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Body, Btn, Choice, Head, JourneyPage, Pane, Reveal, Small, Title } from '@/components/journey/kit'
import { QuotePane } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { MISTAKE_KINDS, MISTAKES, MISTAKES_REVIEWED } from '@/journey/data/mistakes'
import { useJourney } from '@/store/journey'

export default function MistakeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const answer = useJourney((s) => s.answerMistake)
  const [picked, setPicked] = useState<number | null>(null)
  const at = MISTAKES.findIndex((m) => m.id === id)
  const m = MISTAKES[at]
  if (!m) return <Screen><ScreenHeader title="اكتشف الخطأ" /><EmptyState icon="options" title="ما لقيناش الموقف" hint="ارجع واختار موقف تاني." /></Screen>
  const next = MISTAKES[at + 1]
  return (
    <JourneyPage title={m.title} meta={MISTAKE_KINDS[m.kind]}>
      <Pane>
        <Title>فين الغلطة؟</Title>
        {m.steps.map((t, i) => (
          <Choice key={i} label={t} disabled={picked != null}
            // The step at fault is the answer, so it is the one marked right.
            mark={picked == null ? undefined : i === m.wrong ? 'right' : i === picked ? 'wrong' : undefined}
            onPress={() => { setPicked(i); answer(m.id, i === m.wrong) }} />
        ))}
        {picked != null ? (
          <Reveal>
            <Title>{picked === m.wrong ? 'اكتشفتها!' : 'مش دي. الغلطة هي اللي عليها العلامة'}</Title>
            <Body>{m.fix}</Body>
            {MISTAKES_REVIEWED ? null : <Small>في انتظار مراجعة متخصص.</Small>}
          </Reveal>
        ) : null}
      </Pane>
      {picked != null ? (
        <Reveal>
          <Head title="الدليل" />
          {m.refs.map((r) => <QuotePane key={r} at={r} />)}
          {next ? <Btn kind="primary" label="الموقف اللي بعده" onPress={() => router.replace(`/journey/mistake/${next.id}` as never)} /> : null}
        </Reveal>
      ) : null}
    </JourneyPage>
  )
}
