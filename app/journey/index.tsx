import React from 'react'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Head, JourneyPage, Mark, Trail } from '@/components/journey/kit'
import { JOURNEY_COUNT, JOURNEY_GROUPS, JOURNEY_TITLE } from '@/journey/sections'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «رحلتي إلى الله»: the journeys, each on its own and none waiting for another. */
export default function JourneyScreen() {
  const router = useRouter()
  const state = useJourney()
  return (
    <JourneyPage title={JOURNEY_TITLE} meta={`${toArabicNum(JOURNEY_COUNT)} رحلة، ابدأ من اللي محتاجه`}>
      {JOURNEY_GROUPS.map((g) => (
        <React.Fragment key={g.title}>
          <Head title={g.title} />
          {g.items.map((x) => (
            <GlassRow
              key={x.id}
              title={x.title}
              subtitle={x.hint}
              leading={<Mark icon={x.icon} />}
              trailing={<Trail text={x.progress?.(state)} />}
              onPress={() => router.push(x.href as never)}
            />
          ))}
        </React.Fragment>
      ))}
    </JourneyPage>
  )
}
