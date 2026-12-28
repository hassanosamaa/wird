import React, { useState } from 'react'
import { useRouter } from 'expo-router'
import { Body, Btn, Chip, Head, JourneyPage, Lead, Pane, Reveal, Row, Small, Tick, Title } from '@/components/journey/kit'
import { Quote, QuotePane } from '@/components/journey/SourceBlock'
import { showAlert } from '@/components/AppAlert'
import { ALTERNATIVES, HELD, PLAN, QUIT_REFS, SLIPPED, TRIGGERS } from '@/journey/data/quit'
import { dayNumber } from '@/journey/sources'
import { toArabicNum } from '@/memorizeMap'
import { useJourney, type QuitPlan } from '@/store/journey'
import { dayKey } from '@/store/sunan'

const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

/** «تحدي الخروج من الذنب»: what leads to it, what to do instead, and a day at a time. */
export default function QuitScreen() {
  const plan = useJourney((s) => s.quit)
  const [editing, setEditing] = useState(false)
  return (
    <JourneyPage title="تحدي الخروج من الذنب" meta="خطوة هادية كل يوم">
      {plan && !editing ? <Follow plan={plan} onEdit={() => setEditing(true)} /> : <Setup plan={plan} onDone={() => setEditing(false)} />}
      <Head title="افتكر دايمًا" />
      {QUIT_REFS.map((r) => <QuotePane key={r} at={r} />)}
      <Lead>لو اللي بتحاول تسيبه إدمان أو بيأذي صحتك، الخطة دي مش كفاية لوحدها. كلّم دكتور متخصص، وده من الأخذ بالأسباب.</Lead>
    </JourneyPage>
  )
}

function Setup({ plan, onDone }: { plan: QuitPlan | null; onDone: () => void }) {
  const start = useJourney((s) => s.startQuit)
  const [triggers, setTriggers] = useState(plan?.triggers ?? [])
  const [alternatives, setAlternatives] = useState(plan?.alternatives ?? [])
  return (
    <>
      <Lead>مش هنسألك عن العادة نفسها، انت عارفها. اختار بس إيه اللي بيجرّك ليها، وهتعمل إيه بدالها. كل ده على موبايلك، وتقدر تمسحه في أي وقت.</Lead>
      <Head title="إيه اللي بيجرّك ليها؟" />
      <Row>{TRIGGERS.map((t) => <Chip key={t} label={t} on={triggers.includes(t)} onPress={() => setTriggers(flip(triggers, t))} />)}</Row>
      <Head title="هتعمل إيه بدالها؟" />
      <Row>{ALTERNATIVES.map((t) => <Chip key={t} label={t} on={alternatives.includes(t)} onPress={() => setAlternatives(flip(alternatives, t))} />)}</Row>
      <Btn kind="primary" label={plan ? 'احفظ الخطة' : 'ابدأ الخطة'} disabled={!triggers.length || !alternatives.length} onPress={() => { start(triggers, alternatives); onDone() }} />
      {!triggers.length || !alternatives.length ? <Small>اختار حاجة واحدة على الأقل من كل قايمة.</Small> : null}
      {plan ? <Btn kind="quiet" label="ارجع من غير حفظ" onPress={onDone} /> : null}
    </>
  )
}

function Follow({ plan, onEdit }: { plan: QuitPlan; onEdit: () => void }) {
  const router = useRouter()
  const { toggleQuitStep, logQuit, clearQuit } = useJourney.getState()
  const today = plan.log[dayKey()]
  const steps = plan.today.day === dayKey() ? plan.today.ids : []
  const held = Object.values(plan.log).filter((x) => x === 'held').length
  const [urge, setUrge] = useState<number | null>(null)
  const slip = SLIPPED[dayNumber() % SLIPPED.length]
  return (
    <>
      <Pane tone="lit">
        <Title>{held ? `${toArabicNum(held)} ${held > 2 && held < 11 ? 'أيام كسبتها' : 'يوم كسبته'}` : 'أول يوم في الطريق'}</Title>
        <Body quiet>الأيام دي بتفضل ليك، حتى لو وقعت في يوم.</Body>
      </Pane>

      <Head title="حاسس بالرغبة دلوقتي؟" />
      <Pane>
        {urge == null ? <Btn label="محتاج بديل حالًا" icon="flame" onPress={() => setUrge(0)} /> : (
          <Reveal key={urge}>
            <Title>{plan.alternatives[urge % plan.alternatives.length]}</Title>
            <Body>اعملها دلوقتي، وغيّر المكان اللي انت فيه. الرغبة بتهدى لو شغلت نفسك عنها.</Body>
            {plan.alternatives.length > 1 ? <Btn label="بديل تاني" icon="repeat" onPress={() => setUrge(urge + 1)} /> : null}
          </Reveal>
        )}
      </Pane>

      <Head title="خطة النهارده" meta={`${toArabicNum(steps.length)} من ${toArabicNum(PLAN.length)}`} />
      <Pane>
        {PLAN.map((t, i) => <Tick key={t} label={t} done={steps.includes(i)} onPress={() => toggleQuitStep(i)} />)}
        <Small>خد بالك من: {plan.triggers.join('، ')}</Small>
      </Pane>

      <Head title="يومك عدّى إزاي؟" />
      <Pane>
        {today ? (
          <Reveal key={today}>
            {today === 'held' ? <Title>{HELD[dayNumber() % HELD.length]}</Title> : (
              <>
                <Title>{slip.text}</Title>
                <Quote at={slip.ref} />
                <Btn label="آيات التوبة" icon="mushaf" onPress={() => router.push('/journey/explore/repentance' as never)} />
              </>
            )}
            <Btn kind="quiet" label="غيّر إجابة النهارده" onPress={() => logQuit(today === 'held' ? 'slip' : 'held')} />
          </Reveal>
        ) : (
          <>
            <Btn kind="primary" label="الحمد لله، ثبتّ" onPress={() => logQuit('held')} />
            <Btn label="وقعت، وعايز أقوم" onPress={() => logQuit('slip')} />
          </>
        )}
      </Pane>
      <Btn label="عدّل الخطة" icon="edit" onPress={onEdit} />
      <Btn kind="danger" label="امسح كل حاجة هنا" onPress={() => showAlert('تمسح الخطة والأيام كلها؟', 'مش هيفضل أي أثر ليها على الموبايل.', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'امسح', style: 'destructive', onPress: clearQuit },
      ])} />
    </>
  )
}
