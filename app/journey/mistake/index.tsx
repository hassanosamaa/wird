import React, { useState } from 'react'
import { useRouter } from 'expo-router'
import { GlassNum, GlassRow } from '@/components/CoverPage'
import { Chip, JourneyPage, Lead, Row, Trail } from '@/components/journey/kit'
import { MISTAKE_KINDS, MISTAKES, MISTAKES_REVIEWED, type Mistake } from '@/journey/data/mistakes'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «اكتشف الخطأ»: the scenes, by what they are about. */
export default function MistakesScreen() {
  const router = useRouter()
  const answers = useJourney((s) => s.mistakes)
  const [kind, setKind] = useState<Mistake['kind'] | null>(null)
  return (
    <JourneyPage title="اكتشف الخطأ" meta={`${toArabicNum(Object.keys(answers).length)} من ${toArabicNum(MISTAKES.length)} مواقف`}>
      <Lead>كل موقف فيه خطوة غلط. اكتشفها، وشوف التصحيح بدليله.</Lead>
      {MISTAKES_REVIEWED ? null : <Lead>المحتوى ده بأدلته، ولسه في انتظار مراجعة متخصص. لو عندك حالة خاصة اسأل أهل العلم.</Lead>}
      <Row>
        {(Object.keys(MISTAKE_KINDS) as Mistake['kind'][]).map((k) => <Chip key={k} label={MISTAKE_KINDS[k]} on={kind === k} onPress={() => setKind(kind === k ? null : k)} />)}
      </Row>
      {MISTAKES.map((m, i) => (kind && m.kind !== kind ? null : (
        <GlassRow key={m.id} title={m.title} subtitle={MISTAKE_KINDS[m.kind]} leading={<GlassNum value={toArabicNum(i + 1)} />}
          trailing={<Trail done={m.id in answers} />} onPress={() => router.push(`/journey/mistake/${m.id}` as never)} />
      )))}
    </JourneyPage>
  )
}
