import React, { useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { Field, JourneyPage, Pane, Small, Title } from '@/components/journey/kit'
import { useHabibEpisodes } from '@/habibAudio'
import { HABIB_ART } from '@/libraryArt'
import { toArabicNum } from '@/memorizeMap'
import { useHabibLearned } from '@/store/habibLearned'

/**
 * «اتعلمت إيه؟»: what the listener takes from one episode of «الحبيب… كأنك
 * تراه», in their own words.
 */
export default function HabibLessonScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>()
  const episode = useHabibEpisodes().items.find((it) => it.slug === slug)
  const saved = useHabibLearned((s) => s.words[slug] ?? '')
  const write = useHabibLearned((s) => s.write)
  // As typed: the store drops a text of spaces alone, which must not fight the keyboard.
  const [text, setText] = useState(saved)

  return (
    <JourneyPage
      cover={HABIB_ART}
      title="اتعلمت إيه؟"
      meta={episode ? `الحلقة ${toArabicNum(episode.order)} · ${episode.title}` : ''}
    >
      <Pane>
        <Title>إيه اللي خرجت بيه من الحلقة؟</Title>
        <Field
          value={text}
          onChangeText={(t) => { setText(t); write(slug, t) }}
          placeholder="اكتب بكلامك اتعلمت إيه من السيرة…"
          lines={5}
        />
        <Small>{text.trim() ? 'اتحفظ على موبايلك، وتقدر ترجع تعدّله في أي وقت.' : 'اللي هتكتبه بيتحفظ لوحده على موبايلك.'}</Small>
      </Pane>
    </JourneyPage>
  )
}
