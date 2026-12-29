import React from 'react'
import { useRouter } from 'expo-router'
import { JourneyPage, Line, List, Mark, StartCard } from '@/components/journey/kit'
import { TOPICS } from '@/journey/data/explore'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «القرآن بطريقة الاكتشاف»: the subjects, each a map of ayat. */
export default function ExploreScreen() {
  const router = useRouter()
  const seen = useJourney((s) => s.explored)
  const full = (t: (typeof TOPICS)[number]) => (seen[t.id]?.length ?? 0) >= t.nodes.length
  const next = TOPICS.find((t) => !full(t))
  const open = (id: string) => router.push(`/journey/explore/${id}` as never)
  return (
    <JourneyPage title="القرآن بطريقة الاكتشاف" meta="كل آية تفتح لك آية">
      <StartCard lead="اختار موضوع، وابدأ من أي آية في خريطته. كل آية بتوصّلك للي بعدها." done={TOPICS.filter(full).length} all={TOPICS.length} next={next?.title} started={!!next && !!seen[next.id]?.length} onNext={() => next && open(next.id)} />
      <List>{TOPICS.map((t) => {
        const n = seen[t.id]?.length ?? 0
        return (
          <Line key={t.id} title={t.title} hint={`${toArabicNum(t.nodes.length)} محطات من القرآن`} leading={<Mark icon="map" />}
            at={n ? `${toArabicNum(n)} من ${toArabicNum(t.nodes.length)}` : null} done={full(t)} onPress={() => open(t.id)} />
        )
      })}</List>
    </JourneyPage>
  )
}
