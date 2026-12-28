import React, { useEffect } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { Body, Head, JourneyPage, Pane } from '@/components/journey/kit'
import { QuotePane } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { MOMENT_STATES, momentById } from '@/journey/data/moments'
import { useJourney } from '@/store/journey'

export default function MomentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const m = momentById(id)
  const state = MOMENT_STATES.find((x) => x.moments.some((y) => y.id === id))
  const read = useJourney((s) => s.readMoment)
  useEffect(() => { if (m) read(m.id) }, [m, read])
  if (!m) return <Screen><ScreenHeader title="مكتبة المواقف" /><EmptyState icon="book" title="ما لقيناش الموقف" hint="ارجع واختار موقف تاني." /></Screen>
  return (
    <JourneyPage title={m.title} meta={state?.title ?? ''}>
      {m.story.map((r) => <QuotePane key={r} at={r} />)}
      <Head title="الدرس المستفاد" />
      <Pane tone="lit"><Body>{m.lesson}</Body></Pane>
      {m.proof ? <><Head title="من القرآن والسنة" /><QuotePane at={m.proof} /></> : null}
    </JourneyPage>
  )
}
