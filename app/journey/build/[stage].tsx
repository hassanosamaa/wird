import React, { useEffect, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Body, Btn, Head, JourneyPage, Lead, Mark, Pane, Small, Steps, Tick, Title, Trail } from '@/components/journey/kit'
import { Quiz } from '@/components/journey/Quiz'
import { QuotePane } from '@/components/journey/SourceBlock'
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
          <Small>{toArabicNum(days)} من {toArabicNum(STAGE_DAYS)} أيام كملت فيها المهام التلاتة. مش لازم تكون ورا بعض.</Small>
          <Steps done={days} all={STAGE_DAYS} />
          <Small>{rec.challenge ? '✓ التحدي تم' : '• فاضل التحدي'}</Small>
          <Small>{rec.best >= STAGE_PASS ? '✓ الأسئلة تمت' : `• فاضل الأسئلة: ${toArabicNum(STAGE_PASS)} صح من ${toArabicNum(stage.quiz.length)}`}</Small>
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
      {stage.refs.map((r) => <QuotePane key={r} at={r} />)}

      <Head title="كتب المرحلة" />
      {stage.books.map((b) => (
        <GlassRow key={b.href} title={b.title} subtitle={b.note} leading={<Mark icon="book" />} trailing={<Trail />} onPress={() => router.push(b.href as never)} />
      ))}

      <Head title="مقاطع المرحلة" />
      {stage.clips.map((c) => {
        const video = c.seerah != null && !!videos[String(c.seerah + 1)]
        const href = c.hadith != null ? `/hadith/${c.hadith}` : video ? `/seerah/video?id=${c.seerah}` : `/seerah/${c.seerah}`
        return (
          <GlassRow
            key={c.title}
            title={c.title}
            subtitle={c.seerah != null && !video ? 'من السيرة، للقراءة' : c.note}
            leading={<Mark icon={video ? 'play' : c.hadith != null ? 'headphones' : 'read'} />}
            trailing={<Trail />}
            onPress={() => router.push(href as never)}
          />
        )
      })}

      <Head title="اختبر نفسك" meta={rec.best ? `أحسن نتيجة ${toArabicNum(rec.best)} من ${toArabicNum(stage.quiz.length)}` : undefined} />
      {quiz
        ? <Quiz questions={stage.quiz} pass={STAGE_PASS} onEnd={(n) => scoreStage(stage.id, n)} />
        : <Pane><Body>{toArabicNum(stage.quiz.length)} أسئلة سريعة، وكل إجابة معاها دليلها.</Body><Btn label="ابدأ الأسئلة" onPress={() => setQuiz(true)} /></Pane>}
    </JourneyPage>
  )
}
