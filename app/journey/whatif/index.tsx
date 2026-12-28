import React from 'react'
import { useRouter } from 'expo-router'
import { GlassNum, GlassRow } from '@/components/CoverPage'
import { JourneyPage, Lead, Trail } from '@/components/journey/kit'
import { SCENES } from '@/journey/data/whatif'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

/** «ماذا لو كنت مكانه؟»: the scenes, each beside a Companion. */
export default function WhatIfScreen() {
  const router = useRouter()
  const chosen = useJourney((s) => s.scenes)
  return (
    <JourneyPage title="ماذا لو كنت مكانه؟" meta="اختار، وبعدها شوف اللي حصل">
      <Lead>هتقف مكان صحابي في لحظة قرار. مفيش درجات: الاختيار عشان تفكّر، والحكاية الحقيقية بعده بمصدرها.</Lead>
      {SCENES.map((x, i) => (
        <GlassRow key={x.id} title={x.title} subtitle={x.who} leading={<GlassNum value={toArabicNum(i + 1)} />} trailing={<Trail done={x.id in chosen} />} onPress={() => router.push(`/journey/whatif/${x.id}` as never)} />
      ))}
    </JourneyPage>
  )
}
