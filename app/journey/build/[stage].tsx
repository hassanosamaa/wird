import React, { useEffect, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Body, Btn, Head, JourneyPage, Lead, Line, List, Mark, Need, Pane, Steps, Tick, Title } from '@/components/journey/kit'
import { Quiz } from '@/components/journey/Quiz'
import { Quotes } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { STAGES, STAGE_DAYS, STAGE_PASS, stageById, type Stage } from '@/journey/data/stages'
import { toArabicNum } from '@/memorizeMap'
import { refreshSeerahVideos, useSeerahVideos } from '@/seerahVideos'
import { stageDone, stagesDone, useJourney, useStage } from '@/store/journey'
import { dayKey } from '@/store/sunan'

export default function StageScreen() {
  const { stage: id } = useLocalSearchParams<{ stage: string }>()
  const at = STAGES.findIndex((x) => x.id === id)
  const open = useJourney((s) => stagesDone(s.stages))
  const stage = stageById(id)
  if (!stage || at > open) {
    return (
      <Screen>
        <ScreenHeader title="رحلة بناء الإنسان" />
        <EmptyState icon="lock" title="المرحلة لسه مقفولة" hint="كمّل المرحلة اللي قبلها وهتتفتح لوحدها." />
      </Screen>
    )
  }
  return <StagePage stage={stage} at={at} />
}

function StagePage({ stage, at }: { stage: Stage; at: number }) {
  const router = useRouter()
  const rec = useStage(stage.id)
  const { toggleTask, setChallenge, scoreStage } = useJourney.getState()
  const videos = useSeerahVideos((s) => s.videos)
  const [quiz, setQuiz] = useState(false)
  useEffect(() => { void refreshSeerahVideos() }, [])

  const today = rec.today.day === dayKey() ? rec.today.ids : []
  const days = Math.min(STAGE_DAYS, rec.days.length)
  const done = stageDone(rec)
  const next = STAGES[at + 1]

  return (
    <JourneyPage title={stage.title} meta={`المرحلة ${toArabicNum(at + 1)} من ${toArabicNum(STAGES.length)}`}>
      <Lead>{stage.aim}</Lead>

      {done ? (
        <Pane tone="lit">
          <Title>أنجزت المرحلة دي</Title>
          <Body>{next ? `«${next.title}» اتفتحت. حافظ على اللي بنيته هنا، وابدأ.` : 'ختمت المراحل الست. ربنا يثبّتك ويتقبّل منك.'}</Body>
          {next ? <Btn kind="primary" label={`ابدأ ${next.title}`} onPress={() => router.replace(`/journey/build/${next.id}` as never)} /> : null}
        </Pane>
      ) : (
        <Pane>
          <Title>عشان تنجز المرحلة</Title>
          <Need done={days >= STAGE_DAYS} label={`المهام التلاتة: ${toArabicNum(days)} من ${toArabicNum(STAGE_DAYS)} أيام، مش لازم ورا بعض`} />
          <Steps done={days} all={STAGE_DAYS} />
          <Need done={rec.challenge} label="التحدي" />
          <Need done={rec.best >= STAGE_PASS} label={`الأسئلة: ${toArabicNum(STAGE_PASS)} صح من ${toArabicNum(stage.quiz.length)}`} />
        </Pane>
      )}

      <Head title="مهام النهارده" meta={`${toArabicNum(today.length)} من ${toArabicNum(stage.daily.length)}`} />
      <Pane>
        {stage.daily.map((t) => (
          <Tick
            key={t.id}
            label={t.text}
            done={today.includes(t.id)}
            onPress={() => toggleTask(stage.id, t.id, stage.daily.length)}
            onOpen={t.href ? () => router.push(t.href as never) : undefined}
          />
        ))}
      </Pane>

      <Head title="التحدي" />
      <Pane>
        <Title>{stage.challenge.title}</Title>
        <Tick label={stage.challenge.text} done={rec.challenge} onPress={() => setChallenge(stage.id, !rec.challenge)} />
      </Pane>

      <Head title="من القرآن والسنة" />
      <Quotes refs={stage.refs} />

      <Head title="كتب المرحلة" />
      <List>
        {stage.books.map((b) => <Line key={b.href} title={b.title} hint={b.note} leading={<Mark icon="book" />} onPress={() => router.push(b.href as never)} />)}
      </List>

      <Head title="مقاطع المرحلة" />
      <List>{stage.clips.map((c) => {
        const video = c.seerah != null && !!videos[String(c.seerah + 1)]
        const href = c.hadith != null ? `/hadith/${c.hadith}` : video ? `/seerah/video?id=${c.seerah}` : `/seerah/${c.seerah}`
        return (
          <Line
            key={c.title}
            title={c.title}
            hint={c.seerah != null && !video ? 'من السيرة، للقراءة' : c.note}
            leading={<Mark icon={video ? 'play' : c.hadith != null ? 'headphones' : 'read'} />}
            onPress={() => router.push(href as never)}
          />
        )
      })}</List>

      <Head title="اختبر نفسك" meta={rec.best ? `أحسن نتيجة ${toArabicNum(rec.best)} من ${toArabicNum(stage.quiz.length)}` : undefined} />
      {quiz
        ? <Quiz questions={stage.quiz} pass={STAGE_PASS} onEnd={(n) => scoreStage(stage.id, n)} />
        : <Pane><Body>{toArabicNum(stage.quiz.length)} أسئلة سريعة، وكل إجابة معاها دليلها.</Body><Btn label="ابدأ الأسئلة" onPress={() => setQuiz(true)} /></Pane>}
    </JourneyPage>
  )
}
