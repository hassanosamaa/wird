import React, { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Body, Btn, Choice, Head, JourneyPage, Pane, Reveal, Small, Title } from '@/components/journey/kit'
import { QuotePane } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { SCENES, sceneById } from '@/journey/data/whatif'
import { useJourney } from '@/store/journey'

export default function SceneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const x = sceneById(id)
  const before = useJourney((s) => s.scenes[id])
  const choose = useJourney((s) => s.chooseScene)
  const [picked, setPicked] = useState<number | null>(before ?? null)
  if (!x) return <Screen><ScreenHeader title="ماذا لو كنت مكانه؟" /><EmptyState icon="bulb" title="ما لقيناش الموقف" hint="ارجع واختار موقف تاني." /></Screen>
  const next = SCENES[SCENES.indexOf(x) + 1]
  return (
    <JourneyPage title={x.title} meta={x.who}>
      <Pane>
        <Body>{x.scene}</Body>
        <Title>لو كنت مكانه، ماذا كنت ستفعل؟</Title>
        {x.options.map((o, i) => (
          <Choice key={i} label={o.text} disabled={picked != null} mark={picked === i ? 'picked' : undefined} onPress={() => { setPicked(i); choose(x.id, i) }} />
        ))}
        {picked != null ? (
          <Reveal>
            <Body>{x.options[picked].reply}</Body>
            {picked !== x.near ? <Small>الأقرب للي حصل: «{x.options[x.near].text}»</Small> : <Small>ده الأقرب للي حصل.</Small>}
            <Btn kind="quiet" label="اختار تاني" onPress={() => setPicked(null)} />
          </Reveal>
        ) : null}
      </Pane>
      {picked != null ? (
        <Reveal>
          <Head title="اللي حصل فعلًا" />
          {x.story.map((r) => <QuotePane key={r} at={r} />)}
          <Head title="الدرس" />
          <Pane tone="lit"><Body>{x.lesson}</Body></Pane>
          {x.proof ? <><Head title="من القرآن والسنة" /><QuotePane at={x.proof} /></> : null}
          {next ? <Btn kind="primary" label={`الموقف اللي بعده: ${next.title}`} onPress={() => router.replace(`/journey/whatif/${next.id}` as never)} /> : null}
        </Reveal>
      ) : null}
    </JourneyPage>
  )
}
