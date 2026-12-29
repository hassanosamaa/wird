import React from 'react'
import { useRouter } from 'expo-router'
import { JourneyPage, Line, List, Num, StartCard } from '@/components/journey/kit'
import { SCENES } from '@/journey/data/whatif'
import { useJourney } from '@/store/journey'

/** «ماذا لو كنت مكانه؟»: the scenes, each beside a Companion. */
export default function WhatIfScreen() {
  const router = useRouter()
  const chosen = useJourney((s) => s.scenes)
  const next = SCENES.find((x) => !(x.id in chosen))
  const open = (id: string) => router.push(`/journey/whatif/${id}` as never)
  return (
    <JourneyPage title="ماذا لو كنت مكانه؟" meta="اختار، وبعدها شوف اللي حصل">
      <StartCard lead="هتقف مكان صحابي في لحظة قرار. مفيش درجات: الاختيار عشان تفكّر، والحكاية الحقيقية بعده بمصدرها." done={SCENES.filter((x) => x.id in chosen).length} all={SCENES.length} next={next?.title} onNext={() => next && open(next.id)} />
      <List>
        {SCENES.map((x, i) => <Line key={x.id} title={x.title} hint={x.who} leading={<Num n={i + 1} />} done={x.id in chosen} onPress={() => open(x.id)} />)}
      </List>
    </JourneyPage>
  )
}
