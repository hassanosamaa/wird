import React, { useState } from 'react'
import { Body, Btn, Chip, Field, Head, JourneyPage, Kept, Lead, Pane, Reveal, Row, Small, Title } from '@/components/journey/kit'
import { showAlert } from '@/components/AppAlert'
import { LETTER_DAYS, LETTER_STARTS } from '@/journey/data/letters'
import { bookLetter, unbookLetter } from '@/journey/letterRemind'
import { toArabicNum } from '@/memorizeMap'
import { useJourney, type Letter } from '@/store/journey'

const dateOf = (at: number) => { const d = new Date(at); return toArabicNum(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`) }
const SPAN: Record<number, string> = { 30: 'بعد ٣٠ يوم', 90: 'بعد ٩٠ يوم', 365: 'بعد سنة' }

/** «رسالة إلى نفسي في المستقبل»: written, shut until its day, then opened and answered. */
export default function LetterScreen() {
  const letters = useJourney((s) => s.letters)
  const add = useJourney((s) => s.addLetter)
  const [text, setText] = useState('')
  const [days, setDays] = useState<number>(LETTER_DAYS[0])
  const [sent, setSent] = useState<{ letter: Letter; booked: boolean } | null>(null)

  const seal = async () => {
    const letter = add(text.trim(), days)
    setText('')
    setSent({ letter, booked: await bookLetter(letter) })
  }
  return (
    <JourneyPage title="رسالة إلى نفسي في المستقبل" meta="اكتبها دلوقتي، وافتحها بعدين">
      {letters.length ? <Head title="رسايلك" /> : null}
      {letters.map((l) => <Sealed key={l.id} letter={l} />)}

      <Head title="اكتب رسالة" />
      <Lead>عايز تبقى إيه لما تفتحها؟ اكتب لنفسك بصدق، ومحدش هيقراها غيرك.</Lead>
      {text ? null : <Row>{LETTER_STARTS.map((t) => <Chip key={t} label={`${t.trim()}…`} onPress={() => setText(t)} />)}</Row>}
      <Pane>
        <Field value={text} onChangeText={setText} lines={7} max={5000} placeholder="إلى نفسي…" />
        <Title>تتفتح إمتى؟</Title>
        <Row>{LETTER_DAYS.map((d) => <Chip key={d} label={SPAN[d]} on={days === d} onPress={() => setDays(d)} />)}</Row>
        <Btn kind="primary" icon="lock" label="اقفل الرسالة" disabled={!text.trim()} onPress={() => void seal()} />
        <Small>بعد ما تقفلها مش هتتفتح قبل معادها. ومحفوظة على الموبايل ده بس: لو مسحت التطبيق هتروح.</Small>
      </Pane>
      {sent ? (
        <Reveal>
          <Pane tone="lit">
            <Title>اتقفلت لحد {dateOf(sent.letter.opensAt)}</Title>
            <Body>{sent.booked ? 'هنفكّرك بيها في يومها.' : 'الإشعارات مقفولة، فافتكر ترجع لها في يومها.'}</Body>
          </Pane>
        </Reveal>
      ) : null}
    </JourneyPage>
  )
}

function Sealed({ letter: l }: { letter: Letter }) {
  const { openLetter, reflectLetter, removeLetter } = useJourney.getState()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(l.reflection ?? '')
  const left = Math.ceil((l.opensAt - Date.now()) / 86_400_000)
  const ready = left <= 0
  const remove = () => showAlert('تحذف الرسالة؟', ready ? 'مش هتقدر ترجّعها.' : 'لسه ما اتفتحتش، ومش هتقدر ترجّعها.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'احذف', style: 'destructive', onPress: () => { void unbookLetter(l.id); removeLetter(l.id) } },
  ])
  return (
    <Pane tone={ready && !l.openedAt ? 'lit' : undefined}>
      <Kept label="احذف الرسالة" onDelete={remove}>
        <Title>{ready ? (l.openedAt ? 'رسالة فتحتها' : 'رسالتك جاهزة تتفتح') : 'رسالة مقفولة'}</Title>
        <Small>كتبتها {dateOf(l.at)} · {ready ? `معادها ${dateOf(l.opensAt)}` : `فاضل ${toArabicNum(left)} يوم`}</Small>
      </Kept>
      {ready && !open ? <Btn icon="read" label={l.openedAt ? 'اقراها تاني' : 'افتح الرسالة'} onPress={() => { setOpen(true); if (!l.openedAt) openLetter(l.id) }} /> : null}
      {open ? (
        <Reveal>
          <Body>{l.text}</Body>
          <Title>وصلت لإيه من اللي كنت عايزه؟</Title>
          <Field value={note} onChangeText={setNote} lines={3} placeholder="اكتب اللي اتحقق، واللي لسه…" />
          <Btn label={l.reflection && l.reflection === note.trim() ? 'اتحفظ' : 'احفظ'} disabled={!note.trim() || l.reflection === note.trim()} onPress={() => reflectLetter(l.id, note.trim())} />
        </Reveal>
      ) : null}
    </Pane>
  )
}
