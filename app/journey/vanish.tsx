import React, { useState } from 'react'
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated'
import { duration } from '@/animations/motion'
import { Body, Btn, Head, JourneyPage, Lead, Pane, Title } from '@/components/journey/kit'
import { QuotePane } from '@/components/journey/SourceBlock'
import { VANISH, VANISH_REF } from '@/journey/data/deeds'
import { dayNumber } from '@/journey/sources'
import { useJourney } from '@/store/journey'
import { dayKey } from '@/store/sunan'

/** «افعل الخير واختفِ»: a deed for today. Done, it goes, and nothing is said of it again. */
export default function VanishScreen() {
  const reduced = useReducedMotion()
  const gone = useJourney((s) => s.vanished === dayKey())
  const vanish = useJourney((s) => s.vanish)
  const [skip, setSkip] = useState(0)
  return (
    <JourneyPage title="افعل الخير واختفِ" meta="من غير نقاط ولا ميداليات">
      <Lead>عمل واحد النهارده، محدش يعرف بيه. مفيش عدّاد ولا ترتيب، والتطبيق نفسه مش هيفتكره.</Lead>
      {gone ? (
        <Animated.View key="gone" entering={reduced ? undefined : FadeIn.delay(duration.slow).duration(duration.verySlow)}>
          <Pane><Title>اختفى</Title><Body>بينك وبين ربنا. ارجع بكرة لعمل جديد.</Body></Pane>
        </Animated.View>
      ) : (
        <Animated.View key={skip} entering={reduced ? undefined : FadeIn.duration(duration.slow)} exiting={reduced ? undefined : FadeOut.duration(duration.verySlow)}>
          <Pane>
            <Title>{VANISH[(dayNumber() + skip) % VANISH.length]}</Title>
            <Btn kind="primary" label="عملته… واختفيت" onPress={vanish} />
            <Btn kind="quiet" label="مش مناسب ليا، غيّره" onPress={() => setSkip(skip + 1)} />
          </Pane>
        </Animated.View>
      )}
      <Head title="لوجه الله" />
      <QuotePane at={VANISH_REF} />
    </JourneyPage>
  )
}
