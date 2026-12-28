import React from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Head, JourneyPage, Lead, Pane, Tick } from '@/components/journey/kit'
import { QuotePane } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { doorById } from '@/journey/data/impact'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

export default function DoorScreen() {
  const { door: id } = useLocalSearchParams<{ door: string }>()
  const router = useRouter()
  const done = useJourney((s) => s.impact)
  const toggle = useJourney((s) => s.toggleImpact)
  const door = doorById(id)
  if (!door) return <Screen><ScreenHeader title="خريطة أثر الخير" /><EmptyState icon="leaf" title="ما لقيناش الباب" hint="ارجع للخريطة واختار باب تاني." /></Screen>
  const n = door.tasks.filter((t) => done.includes(`${door.id}.${t.id}`)).length
  return (
    <JourneyPage title={door.title} meta={door.aim}>
      <Head title="أفكار ومهام" meta={`${toArabicNum(n)} من ${toArabicNum(door.tasks.length)}`} />
      <Pane>
        {door.tasks.map((t) => (
          <Tick key={t.id} label={t.text} done={done.includes(`${door.id}.${t.id}`)} onPress={() => toggle(`${door.id}.${t.id}`)} onOpen={t.href ? () => router.push(t.href as never) : undefined} />
        ))}
      </Pane>
      <Lead>اعمل اللي تقدر عليه، وكرّره. القليل الدايم أحسن من الكتير اللي بيقف.</Lead>
      <Head title="فضل الباب ده" />
      {door.refs.map((r) => <QuotePane key={r} at={r} />)}
    </JourneyPage>
  )
}
