import React, { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Body, Btn, Head, JourneyPage, Lead, Mark, Pane, Small, Trail } from '@/components/journey/kit'
import { AyahText } from '@/components/journey/SourceBlock'
import { PressableScale } from '@/components/PressableScale'
import { SearchField } from '@/components/ui'
import { showAlert } from '@/components/AppAlert'
import { LIVED } from '@/journey/data/ayat'
import { ayahPlace, dayNumber, mushafAyah, sourceOf } from '@/journey/sources'
import { toArabicNum } from '@/memorizeMap'
import { searchAyahs } from '@/quranSearch'
import { useJourney } from '@/store/journey'

/** A reference as it stands in a link: «94:5-6» as 94-5-6. */
const slug = (ref: string) => ref.replace('q:', '').replace(':', '-')
const placeOf = (ref: string) => {
  const [a, b] = ref.replace('q:', '').split(':')
  const [from, to = from] = b.split('-').map(Number)
  return ayahPlace(Number(a), from, to)
}

/** «عِش مع آية»: today's ayah, the ones to choose from, any other found by a word, and what was written. */
export default function LiveAyahScreen() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const notes = useJourney((s) => s.tadabbur)
  const remove = useJourney((s) => s.removeTadabbur)
  const today = LIVED[dayNumber() % LIVED.length]
  const src = sourceOf(today.ref)
  const found = useMemo(() => (q.trim().length > 1 ? searchAyahs(q, 12) : null), [q])
  const open = (ref: string) => router.push(`/journey/ayah/${slug(ref)}` as never)

  return (
    <JourneyPage title="عِش مع آية" meta="كلمة كلمة، لحد ما تعمل بيها">
      <Head title="آية النهارده" />
      <Pane>
        {src?.kind === 'ayah' ? <AyahText source={src} /> : null}
        <Small>{placeOf(today.ref)}</Small>
        <Btn kind="primary" label="عِش معاها" onPress={() => open(today.ref)} />
      </Pane>

      <Head title="اختار أي آية" />
      <SearchField value={q} onChangeText={setQ} placeholder="اكتب كلمة من الآية…" />
      {found ? (
        found.hits.length ? found.hits.map((h) => {
          const hit = mushafAyah(h.surah, h.numberInSurah)
          return hit ? (
            <PressableScale key={h.number} onPress={() => open(`q:${h.surah}:${h.numberInSurah}`)} scaleTo={0.985} accessibilityLabel={`عِش مع ${hit.cite}`}>
              <Pane><AyahText source={hit} /><Small>{hit.cite}</Small></Pane>
            </PressableScale>
          ) : null
        }) : <Lead>مفيش آية فيها الكلمة دي. جرّب كلمة تانية منها.</Lead>
      ) : LIVED.map((x) => (
        <GlassRow key={x.ref} title={x.title} subtitle={placeOf(x.ref)} leading={<Mark icon="mushaf" />} trailing={<Trail done={notes.some((t) => t.ref === x.ref)} />} onPress={() => open(x.ref)} />
      ))}

      <Head title="تدبّراتي" meta={notes.length ? toArabicNum(notes.length) : undefined} />
      {notes.length ? notes.map((t) => (
        <Pane key={t.id}>
          <Small>{placeOf(t.ref)}</Small>
          <Body>{t.text}</Body>
          <Btn label="ارجع للآية" onPress={() => open(t.ref)} />
          <Btn kind="danger" label="احذف" onPress={() => showAlert('تحذف التدبّر ده؟', 'مش هتقدر ترجّعه.', [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'احذف', style: 'destructive', onPress: () => remove(t.id) },
          ])} />
        </Pane>
      )) : <Lead>أول سطر تكتبه عن آية هتلاقيه هنا.</Lead>}
    </JourneyPage>
  )
}
