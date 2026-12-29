import React from 'react'
import { Head, JourneyPage } from '@/components/journey/kit'
import { PathCard } from '@/components/journey/PathCard'
import { SectionList, TodayTiles } from '@/components/journey/SectionList'
import { JOURNEY_COUNT, JOURNEY_GROUPS, JOURNEY_TITLE, JOURNEY_TODAY } from '@/journey/sections'
import { toArabicNum } from '@/memorizeMap'

/**
 * «رحلتي إلى الله»: the long road first, then what is for today, then the
 * rest by kind. Each stands on its own and none waits for another.
 */
export default function JourneyScreen() {
  return (
    <JourneyPage title={JOURNEY_TITLE} meta={`${toArabicNum(JOURNEY_COUNT)} رحلة، ابدأ من اللي محتاجه`}>
      <PathCard />
      <Head title="النهارده" />
      <TodayTiles items={JOURNEY_TODAY} />
      {JOURNEY_GROUPS.map((g) => (
        <React.Fragment key={g.title}>
          <Head title={g.title} />
          <SectionList items={g.items} />
        </React.Fragment>
      ))}
    </JourneyPage>
  )
}
