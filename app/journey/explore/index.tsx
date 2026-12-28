import React from 'react'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { JourneyPage, Lead, Mark, Trail } from '@/components/journey/kit'
import { TOPICS } from '@/journey/data/explore'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «القرآن بطريقة الاكتشاف»: the subjects, each a map of ayat. */
export default function ExploreScreen() {
  const router = useRouter()
  const seen = useJourney((s) => s.explored)
  return (
    <JourneyPage title="القرآن بطريقة الاكتشاف" meta="كل آية تفتح لك آية">
      <Lead>اختار موضوع، وابدأ من أي آية في خريطته. كل آية بتوصّلك للي بعدها.</Lead>
      {TOPICS.map((t) => {
        const n = seen[t.id]?.length ?? 0
        return (
          <GlassRow key={t.id} title={t.title} subtitle={`${toArabicNum(t.nodes.length)} محطات من القرآن`} leading={<Mark icon="map" />}
            trailing={<Trail text={n ? `${toArabicNum(n)}/${toArabicNum(t.nodes.length)}` : null} done={n >= t.nodes.length} />}
            onPress={() => router.push(`/journey/explore/${t.id}` as never)} />
        )
      })}
    </JourneyPage>
  )
}
