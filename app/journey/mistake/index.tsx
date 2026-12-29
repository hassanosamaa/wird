import React, { useState } from 'react'
import { useRouter } from 'expo-router'
import { Chip, Head, JourneyPage, Lead, Line, List, Num, Row, StartCard } from '@/components/journey/kit'
import { MISTAKE_KINDS, MISTAKES, MISTAKES_REVIEWED, type Mistake } from '@/journey/data/mistakes'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «اكتشف الخطأ»: the scenes, by what they are about. */
export default function MistakesScreen() {
  const router = useRouter()
  const answers = useJourney((s) => s.mistakes)
  const [kind, setKind] = useState<Mistake['kind'] | null>(null)
  const next = MISTAKES.find((m) => !(m.id in answers))
  const open = (id: string) => router.push(`/journey/mistake/${id}` as never)
  const kinds = Object.keys(MISTAKE_KINDS) as Mistake['kind'][]
  return (
    <JourneyPage title="اكتشف الخطأ" meta={`${toArabicNum(MISTAKES.length)} موقف في العبادة والمعاملة`}>
      <StartCard lead="كل موقف فيه خطوة غلط. اكتشفها، وشوف التصحيح بدليله." done={MISTAKES.filter((m) => m.id in answers).length} all={MISTAKES.length} next={next?.title} onNext={() => next && open(next.id)} />
      {MISTAKES_REVIEWED ? null : <Lead>المحتوى ده بأدلته، ولسه في انتظار مراجعة متخصص. لو عندك حالة خاصة اسأل أهل العلم.</Lead>}
      <Row>
        {kinds.map((k) => <Chip key={k} label={MISTAKE_KINDS[k]} on={kind === k} onPress={() => setKind(kind === k ? null : k)} />)}
      </Row>
      {kinds.filter((k) => !kind || k === kind).map((k) => (
        <React.Fragment key={k}>
          <Head title={MISTAKE_KINDS[k]} />
          <List>
            {MISTAKES.map((m, i) => (m.kind === k ? <Line key={m.id} title={m.title} leading={<Num n={i + 1} />} done={m.id in answers} onPress={() => open(m.id)} /> : null))}
          </List>
        </React.Fragment>
      ))}
    </JourneyPage>
  )
}
