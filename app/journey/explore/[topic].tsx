import React, { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Btn, Head, JourneyPage, Lead, Mark, Reveal, Trail } from '@/components/journey/kit'
import { NodeMap } from '@/components/journey/NodeMap'
import { AyahPane } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { topicById, type Topic } from '@/journey/data/explore'
import { ayahPlace } from '@/journey/sources'
import { themeSections, toArabicNum } from '@/memorizeMap'
import { useJourney } from '@/store/journey'

export default function TopicScreen() {
  const { topic: id } = useLocalSearchParams<{ topic: string }>()
  const topic = topicById(id)
  if (!topic) return <Screen><ScreenHeader title="القرآن بطريقة الاكتشاف" /><EmptyState icon="map" title="ما لقيناش الموضوع" hint="ارجع واختار موضوع تاني." /></Screen>
  return <TopicMap topic={topic} />
}

function TopicMap({ topic }: { topic: Topic }) {
  const router = useRouter()
  const seen = useJourney((s) => s.explored[topic.id]) ?? []
  const explore = useJourney((s) => s.explore)
  const [at, setAt] = useState<number | null>(null)
  const go = (i: number) => { setAt(i); explore(topic.id, i) }
  const node = at == null ? null : topic.nodes[at]
  const more = topic.theme ? themeSections(topic.theme).slice(0, 6) : []

  return (
    <JourneyPage title={topic.title} meta={`اكتشفت ${toArabicNum(seen.length)} من ${toArabicNum(topic.nodes.length)}`}>
      <NodeMap
        center={topic.title}
        active={at ?? undefined}
        nodes={topic.nodes.map((n, i) => ({ label: n.label, seen: seen.includes(i), links: n.links.map(([to]) => to) }))}
        onPick={go}
      />
      {node ? (
        <Reveal key={at}>
          <Head title={node.label} />
          <AyahPane at={node.ref} />
          <Head title="منها توصل لـ" />
          {node.links.map(([to, how]) => (
            <GlassRow key={to} title={topic.nodes[to].label} subtitle={how} leading={<Mark icon="link" />} trailing={<Trail done={seen.includes(to)} />} onPress={() => go(to)} />
          ))}
        </Reveal>
      ) : <Lead>دوس على أي آية في الخريطة تبدأ منها.</Lead>}
      {topic.id === 'fire' ? <Btn label="افتح خريطة التوبة" onPress={() => router.replace('/journey/explore/repentance' as never)} /> : null}
      {more.length ? (
        <>
          <Head title="مقاطع أكتر في نفس الموضوع" />
          {more.map((m) => (
            <GlassRow key={m.id} title={m.title} subtitle={ayahPlace(m.surah, m.from, m.to)} leading={<Mark icon="mushaf" />} trailing={<Trail />}
              onPress={() => router.push(`/quran/${m.surah}?ayah=${m.from}&focusFrom=${m.from}&focusTo=${m.to}` as never)} />
          ))}
        </>
      ) : null}
    </JourneyPage>
  )
}
