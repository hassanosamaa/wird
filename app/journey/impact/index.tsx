import React from 'react'
import { useRouter } from 'expo-router'
import { JourneyPage, Lead } from '@/components/journey/kit'
import { NodeMap } from '@/components/journey/NodeMap'
import { IMPACT } from '@/journey/data/impact'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «خريطة أثر الخير»: the six doors round their middle. */
export default function ImpactScreen() {
  const router = useRouter()
  const done = useJourney((s) => s.impact)
  return (
    <JourneyPage title="خريطة أثر الخير" meta="ستة أبواب يفضل أثرها">
      <Lead>اختار باب، وخد منه مهمة واحدة. الباب بينوّر لما تعمل أول مهمة فيه.</Lead>
      <NodeMap
        center="أثرك"
        nodes={IMPACT.map((d) => {
          const n = d.tasks.filter((t) => done.includes(`${d.id}.${t.id}`)).length
          return { label: n ? `${d.title} ${toArabicNum(n)}/${toArabicNum(d.tasks.length)}` : d.title, icon: d.icon, seen: n > 0 }
        })}
        onPick={(i) => router.push(`/journey/impact/${IMPACT[i].id}` as never)}
      />
    </JourneyPage>
  )
}
