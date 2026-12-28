import React, { useState } from 'react'
import { Keyboard } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Body, Btn, Chip, Field, Head, JourneyPage, Lead, Mark, Pane, Reveal, Row, Small, Title, Trail } from '@/components/journey/kit'
import { AyahPane, QuotePane } from '@/components/journey/SourceBlock'
import { inDanger, subjectsFor } from '@/journey/ask'
import { SUBJECTS, type Subject } from '@/journey/data/ask'
import { momentById } from '@/journey/data/moments'

/**
 * «القرآن يجيب عن سؤالك»: a question led to the subject it is about, and
 * what the books hold on it. The app writes no answer of its own.
 */
export default function AskScreen() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [asked, setAsked] = useState('')
  const [subject, setSubject] = useState<Subject | null>(null)
  const [found, setFound] = useState<Subject[]>([])
  const danger = !!asked && inDanger(asked)

  const ask = () => {
    Keyboard.dismiss()
    const hits = subjectsFor(q)
    setAsked(q.trim())
    setFound(hits)
    setSubject(hits[0] ?? null)
  }
  return (
    <JourneyPage title="القرآن يجيب عن سؤالك" meta="آيات وتفسير وأحاديث بمصادرها">
      <Pane>
        <Title>إيه اللي شاغلك؟</Title>
        <Field value={q} onChangeText={setQ} lines={2} max={300} placeholder="مثلًا: أنا قلقان من المستقبل" />
        <Btn kind="primary" label="دوّر" icon="search" disabled={q.trim().length < 2} onPress={ask} />
        <Small>التطبيق بيوصّل كلامك بموضوع ويعرض اللي في الكتب عنه. مش بيألّف إجابة ولا بيفتي، وسؤالك مش بيتبعت لأي حد.</Small>
      </Pane>

      {danger ? (
        <Pane tone="lit">
          <Title>انت مهم، ومش لوحدك</Title>
          <Body>لو بتفكر تأذي نفسك، كلّم حد بتثق فيه دلوقتي حالًا وخليه معاك، أو اتصل بالطوارئ. وكلّم دكتور نفسي: طلب المساعدة قوة مش ضعف.</Body>
        </Pane>
      ) : null}
      {asked && !found.length && !danger ? (
        <Pane>
          <Title>ما لقيناش موضوع مناسب لسؤالك</Title>
          <Body>مش هنألّف لك إجابة. اختار الأقرب من المواضيع تحت، أو دوّر بكلمة في القرآن. ولو سؤالك حكم شرعي، اسأل دار الإفتاء أو عالم تثق فيه.</Body>
          <Btn label="ابحث في القرآن" icon="search" onPress={() => router.push(`/quran/search?q=${encodeURIComponent(asked)}` as never)} />
        </Pane>
      ) : null}

      {found.length > 1 ? <Row>{found.map((x) => <Chip key={x.id} label={x.title} on={x.id === subject?.id} onPress={() => setSubject(x)} />)}</Row> : null}
      {subject ? <Reveal key={subject.id}><Answer subject={subject} /></Reveal> : null}

      <Head title="كل المواضيع" />
      <Row>
        {SUBJECTS.map((x) => (
          <Chip key={x.id} label={x.title} on={x.id === subject?.id} onPress={() => { setFound([]); setAsked(''); setSubject(x.id === subject?.id ? null : x) }} />
        ))}
      </Row>
    </JourneyPage>
  )
}

function Answer({ subject }: { subject: Subject }) {
  const router = useRouter()
  return (
    <>
      <Head title={`${subject.title}: من القرآن`} />
      {subject.ayat.map((r) => <AyahPane key={r} at={r} />)}
      <Head title="من السنة" />
      {subject.hadith.map((r) => <QuotePane key={r} at={r} />)}
      {subject.moments.length ? <Head title="موقف من السيرة والصحابة" /> : null}
      {subject.moments.map((id) => {
        const m = momentById(id)
        return m ? <GlassRow key={id} title={m.title} leading={<Mark icon="book" />} trailing={<Trail />} onPress={() => router.push(`/journey/moments/${id}` as never)} /> : null
      })}
      <Head title="دعاء مناسب" />
      {subject.duas.map((r) => <QuotePane key={r} at={r} />)}
      <Lead>ده تذكير عام من المصادر، مش فتوى في حالتك.</Lead>
    </>
  )
}
