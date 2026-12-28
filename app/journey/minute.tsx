import React, { useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import { Body, Btn, Chip, Head, JourneyPage, Lead, Pane, Row, Small, Steps, Title } from '@/components/journey/kit'
import { Quote, Tafsir } from '@/components/journey/SourceBlock'
import { MISTAKES } from '@/journey/data/mistakes'
import { SHORT_AYAT, SHORT_HADITHS } from '@/journey/data/minute'
import { dayNumber, sourceOf } from '@/journey/sources'
import { toArabicNum } from '@/memorizeMap'
import { NAMES } from '@/namesOfAllah'
import { SAHABA } from '@/sahaba'
import { SUNAN } from '@/sunan'
import { useJourney } from '@/store/journey'
import { dayKey } from '@/store/sunan'

const KINDS = ['اسم من أسماء الله', 'حديث قصير', 'معلومة عن صحابي', 'سنة نحييها', 'تفسير آية', 'خطأ شائع في الصلاة'] as const
const PRAYER = MISTAKES.filter((m) => m.kind === 'prayer')
const SECONDS = 60

/** «تحدي الدقيقة الواحدة»: one small thing a day, of six kinds in turn. */
export default function MinuteScreen() {
  const day = dayNumber()
  // Each kind comes round every six days, a new one of its own each time.
  const turn = Math.floor(day / KINDS.length)
  const [kind, setKind] = useState(day % KINDS.length)
  const done = useJourney((s) => s.minuteDays.includes(dayKey()))
  const finish = useJourney((s) => s.finishMinute)
  const [left, setLeft] = useState<number | null>(null)

  useEffect(() => {
    if (left == null) return
    if (left === 0) { finish(); return }
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left, finish])

  return (
    <JourneyPage title="تحدي الدقيقة الواحدة" meta={done ? 'دقيقة النهارده تمت' : 'حاجة واحدة نافعة في دقيقة'}>
      <Head title={KINDS[kind]} meta={kind === day % KINDS.length ? 'تحدي النهارده' : undefined} />
      <Pane><Task kind={kind} turn={turn} /></Pane>
      <Pane tone={done ? 'lit' : undefined}>
        {done ? <><Title>تمت دقيقة النهارده</Title><Body>احكي اللي عرفته لحد، أو اعمل بيه قبل ما تنام.</Body></> : (
          <>
            {left != null ? <><Title>فاضل {toArabicNum(left)} ثانية</Title><Steps done={Math.floor((SECONDS - left) / 5)} all={SECONDS / 5} /></> : <Body>شغّل الدقيقة واقرا بتركيز، أو علّم إنك خلّصت.</Body>}
            {left == null ? <Btn kind="primary" icon="timer" label="ابدأ الدقيقة" onPress={() => setLeft(SECONDS)} /> : null}
            <Btn label="خلّصت" icon="check" onPress={() => { setLeft(null); finish() }} />
          </>
        )}
      </Pane>
      <Head title="عندك دقيقة كمان؟" />
      <Row>{KINDS.map((k, i) => <Chip key={k} label={k} on={i === kind} onPress={() => setKind(i)} />)}</Row>
      <Lead>بكرة فيه حاجة جديدة.</Lead>
    </JourneyPage>
  )
}

function Task({ kind, turn }: { kind: number; turn: number }) {
  const router = useRouter()
  const open = (label: string, href: string) => <Btn label={label} onPress={() => router.push(href as never)} />
  switch (kind) {
    case 0: {
      const n = NAMES[turn % NAMES.length]
      return <><Title>{n.name}</Title><Body>{n.meaningAr}</Body><Small>ادعي ربنا بالاسم ده دلوقتي بدعوة واحدة.</Small>{open('افتح صفحة الاسم', `/names/${n.id}`)}</>
    }
    case 1: return <Quote at={SHORT_HADITHS[turn % SHORT_HADITHS.length]} />
    case 2: {
      const i = turn % SAHABA.length
      const c = SAHABA[i]
      return <><Title>{c.name}</Title><Body>{c.sections[0].paragraphs[0]}</Body>{open('كمّل قصته', `/sahaba/${i}`)}</>
    }
    case 3: {
      const x = SUNAN[(turn * 7) % SUNAN.length]
      return <><Title>{x.name}</Title><Body>{x.meta.how}</Body><Quote at={`u:${x.n}`} /></>
    }
    case 4: {
      const ref = SHORT_AYAT[turn % SHORT_AYAT.length]
      const src = sourceOf(ref)
      return <><Quote at={ref} />{src?.kind === 'ayah' ? <Tafsir surah={src.surah} from={src.from} to={src.to} /> : null}</>
    }
    default: {
      const m = PRAYER[turn % PRAYER.length]
      return <><Title>{m.steps[m.wrong]}</Title><Body>{m.fix}</Body><Quote at={m.refs[0]} /></>
    }
  }
}
