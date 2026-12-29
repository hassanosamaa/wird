import React, { useState } from 'react'
import { View } from 'react-native'
import { Body, Btn, Chip, Field, Head, JourneyPage, Kept, Lead, List, Pane, Reveal, Row, Small, Title } from '@/components/journey/kit'
import { Quotes } from '@/components/journey/SourceBlock'
import { showAlert } from '@/components/AppAlert'
import { SECRET_KINDS, SECRET_REFS } from '@/journey/data/deeds'
import { toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

const dateOf = (at: number) => { const d = new Date(at); return toArabicNum(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`) }

/** «صندوق الأعمال الخفية»: put in, closed, and seen only when its owner opens it. Never counted or shared. */
export default function SecretScreen() {
  const deeds = useJourney((s) => s.secrets)
  const { addSecret, removeSecret } = useJourney.getState()
  const [kind, setKind] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [put, setPut] = useState(false)
  const [open, setOpen] = useState(false)

  const add = () => {
    if (!kind) return
    addSecret(kind, note.trim())
    setKind(null); setNote(''); setPut(true)
  }
  return (
    <JourneyPage title="صندوق الأعمال الخفية" meta="أعمال لا يعلمها إلا الله">
      <Lead>حط هنا عمل عملته في السر. مفيش ترتيب ولا عدّاد ولا مشاركة، والكلام محفوظ على موبايلك بس.</Lead>
      {put ? (
        <Reveal>
          <Pane tone="lit">
            <Title>أعمال لا يعلمها إلا الله</Title>
            <Body>اتحطت في الصندوق. انساها، وادعي ربنا يتقبّلها.</Body>
            <Btn label="أضيف عمل تاني" onPress={() => setPut(false)} />
          </Pane>
        </Reveal>
      ) : (
        <>
          <Head title="عملت إيه؟" />
          <Row>{SECRET_KINDS.map((k) => <Chip key={k} label={k} on={kind === k} onPress={() => setKind(kind === k ? null : k)} />)}</Row>
          <Pane>
            <Field value={note} onChangeText={setNote} lines={2} max={300} placeholder="ملاحظة ليك انت (اختياري)" />
            <Small>لو ساعدت حد، ما تكتبش اسمه. الستر من تمام العمل.</Small>
            <Btn kind="primary" icon="lock" label="حطها في الصندوق" disabled={!kind} onPress={add} />
          </Pane>
        </>
      )}

      {deeds.length ? (
        open ? (
          <>
            <Head title="جوه الصندوق" />
            <List>{deeds.map((d) => (
              <View key={d.id} style={{ paddingVertical: 12 }}>
                <Kept label={`احذف: ${d.kind}`} onDelete={() => showAlert('تحذف العمل ده من الصندوق؟', 'هيتمسح من الموبايل بس.', [
                  { text: 'إلغاء', style: 'cancel' },
                  { text: 'احذف', style: 'destructive', onPress: () => removeSecret(d.id) },
                ])}>
                  <Title>{d.kind}</Title>
                  {d.note ? <Body>{d.note}</Body> : null}
                  <Small>{dateOf(d.at)}</Small>
                </Kept>
              </View>
            ))}</List>
            <Btn label="اقفل الصندوق" icon="lock" onPress={() => setOpen(false)} />
          </>
        ) : <Btn label="افتح الصندوق" icon="lock" onPress={() => setOpen(true)} />
      ) : null}

      <Head title="ليه في السر؟" />
      <Quotes refs={SECRET_REFS} />
    </JourneyPage>
  )
}
