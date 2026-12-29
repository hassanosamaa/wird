import React, { useState } from 'react'
import { useRouter } from 'expo-router'
import { Chip, Head, JourneyPage, Lead, Line, List, Mark, Row } from '@/components/journey/kit'
import { MOMENT_STATES } from '@/journey/data/moments'
import { useJourney } from '@/store/journey'

/** «مكتبة المواقف»: how the reader feels, and the moments that answer it. */
export default function MomentsScreen() {
  const router = useRouter()
  const read = useJourney((s) => s.moments)
  const [id, setId] = useState<string | null>(null)
  const states = id ? MOMENT_STATES.filter((x) => x.id === id) : MOMENT_STATES
  return (
    <JourneyPage title="مكتبة المواقف" meta="من السيرة وحياة الصحابة">
      <Lead>حاسس بإيه دلوقتي؟</Lead>
      <Row>{MOMENT_STATES.map((x) => <Chip key={x.id} label={x.title} on={id === x.id} onPress={() => setId(id === x.id ? null : x.id)} />)}</Row>
      {states.map((x) => (
        <React.Fragment key={x.id}>
          <Head title={x.title} meta={x.hint} />
          <List>
            {x.moments.map((m) => <Line key={m.id} title={m.title} leading={<Mark icon={x.icon} />} done={read.includes(m.id)} onPress={() => router.push(`/journey/moments/${m.id}` as never)} />)}
          </List>
        </React.Fragment>
      ))}
    </JourneyPage>
  )
}
