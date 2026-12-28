import React from 'react'
import { useRouter } from 'expo-router'
import { GlassNum, GlassRow } from '@/components/CoverPage'
import { JourneyPage, Lead, Trail } from '@/components/journey/kit'
import { STAGES, STAGE_DAYS } from '@/journey/data/stages'
import { toArabicNum } from '@/memorizeMap'
import { stageDone, stagesDone, useJourney } from '@/store/journey'

/** «رحلة بناء الإنسان»: the six stages, each opened by finishing the one before. */
export default function BuildScreen() {
  const router = useRouter()
  const stages = useJourney((s) => s.stages)
  const open = stagesDone(stages)
  return (
    <JourneyPage title="رحلة بناء الإنسان" meta={`${toArabicNum(open)} من ${toArabicNum(STAGES.length)} مراحل`}>
      <Lead>كل مرحلة فيها مهام كل يوم، وتحدي، وكتب ومقاطع وأسئلة. المرحلة اللي بعدها بتتفتح لما تنجز دي، مش بالنقاط.</Lead>
      {STAGES.map((x, i) => {
        const done = stageDone(stages[x.id])
        const days = Math.min(STAGE_DAYS, stages[x.id]?.days.length ?? 0)
        return (
          <GlassRow
            key={x.id}
            title={x.title}
            subtitle={done ? 'أنجزتها، وتقدر ترجع لها' : i === open && days ? `${toArabicNum(days)} من ${toArabicNum(STAGE_DAYS)} أيام` : i > open ? `تتفتح بعد «${STAGES[i - 1].title}»` : x.aim}
            leading={<GlassNum value={toArabicNum(i + 1)} today={i === open} locked={i > open} />}
            trailing={i > open ? undefined : <Trail done={done} />}
            active={i === open}
            locked={i > open}
            onPress={() => router.push(`/journey/build/${x.id}` as never)}
          />
        )
      })}
    </JourneyPage>
  )
}
