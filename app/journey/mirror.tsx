import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Body, Btn, Choice, JourneyPage, Pane, Reveal, Small, Steps, Title } from '@/components/journey/kit'
import { Quote } from '@/components/journey/SourceBlock'
import { MIRROR } from '@/journey/data/mirror'
import { toArabicNum } from '@/memorizeMap'
import { useJourney, useMirror } from '@/store/journey'

/** «مرآة النفس»: the day's questions, and for each slip one thing to do about it. */
export default function MirrorScreen() {
  const router = useRouter()
  const answers = useMirror()
  const answer = useJourney((s) => s.answerMirror)
  const n = Object.keys(answers).length
  return (
    <JourneyPage title="مرآة النفس" meta={n ? `جاوبت ${toArabicNum(n)} من ${toArabicNum(MIRROR.length)} النهارده` : 'أسئلة آخر اليوم'}>
      <Pane>
        <Body>المراية دي ليك انت، مش عشان تحكم بيها على حد. جاوب بصدق وبهدوء. الإجابات بتتمسح مع أول يوم جديد.</Body>
        <Steps done={n} all={MIRROR.length} />
      </Pane>
      {MIRROR.map((q) => {
        const a = answers[q.id]
        return (
          <Pane key={q.id}>
            <Title>{q.q}</Title>
            <View style={s.pair}>
              {(['yes', 'no'] as const).map((v) => (
                <View key={v} style={s.half}>
                  <Choice label={v === 'yes' ? 'أيوه' : 'لأ'} mark={a === v ? 'picked' : undefined} onPress={() => answer(q.id, v)} />
                </View>
              ))}
            </View>
            {a ? (
              <Reveal key={a}>
                {a === q.slip ? <><Small>خطوة عملية</Small><Body>{q.mend}</Body></> : <Body>{q.good}</Body>}
                <Quote at={q.ref} />
              </Reveal>
            ) : null}
          </Pane>
        )
      })}
      {n === MIRROR.length ? (
        <Reveal>
          <Pane tone="lit">
            <Title>خلّصت محاسبة النهارده</Title>
            <Body>اختار خطوة واحدة بس من اللي فوق واعملها قبل ما تنام، واختم يومك بالاستغفار.</Body>
            <Btn label="أذكار النوم والمساء" icon="moon" onPress={() => router.push('/azkar' as never)} />
          </Pane>
        </Reveal>
      ) : null}
    </JourneyPage>
  )
}

const s = StyleSheet.create({ pair: { flexDirection: 'row', gap: 10 }, half: { flex: 1 } })
