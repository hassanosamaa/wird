import React from 'react'
import { StyleSheet } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated'
import { getPrayerDay } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePrayerSettings } from '@/store/prayer'
import { useNoteReading } from '@/store/lastReading'
import { textKey, useIsSaved, useSavedTexts } from '@/store/savedTexts'
import { dayKey, stageOf, timesOf, useDoneToday, useSunan } from '@/store/sunan'
import { askRemind, cancelRemind } from '@/sunnahRemind'
import { clockText, refText, SUNAN, SUNAN_TITLE, sunnahById, toArabicNum, whenOf } from '@/sunan'
import { EmptyState, ScreenHeader } from '@/components/ui'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { textBlocks, type Block } from '@/reading/pages'
import { Plant } from '@/components/sunan/Plant'
import { SunnahCounter } from '@/components/sunan/SunnahCounter'
import { duration } from '@/animations/motion'

/** One sunnah: how to do it, its hadith, its counter where it is counted, and its plant. */
export default function SunnahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const sunnah = sunnahById(Number(id))
  const route = `/sunan/${id}`
  const { city, country, method, tune } = usePrayerSettings()
  const { data: day } = useApi(() => getPrayerDay(city, country, method), [city, country, method, tune])
  const n = sunnah?.n ?? 0
  const done = useDoneToday(n)
  const count = useSunan((s) => s.counts[n])
  const eve = useSunan((s) => s.pick?.id === n && s.pick.day === dayKey() && !!s.pick.eve)
  const remind = useSunan((s) => s.remind)
  const reminded = remind?.id === n && remind.at > Date.now() ? remind.at : null
  const reduced = useReducedMotion()
  const key = sunnah ? textKey(route, sunnah.text) : null
  const saved = useIsSaved(key)
  useNoteReading(SUNAN_TITLE, sunnah?.name, route)

  if (!sunnah || !key) {
    return (
      <BookScreen>
        <ScreenHeader title={SUNAN_TITLE} />
        <EmptyState icon="leaf" title="مش لاقيين السنة دي" />
      </BookScreen>
    )
  }

  const apply = () => {
    useSunan.getState().toggle(n)
    if (!done && reminded) void cancelRemind()
  }

  const source = `${SUNAN_TITLE} · ${sunnah.name}`
  const toggleSaved = () => {
    const store = useSavedTexts.getState()
    if (saved) store.remove(key)
    else store.add({ id: key, kind: 'sunnah', text: sunnah.text, source, route })
  }

  const when = whenOf(sunnah)
  const blocks: Block[] = [
    { title: sunnah.title, label: when ? `${when} · طبّقها كده` : 'طبّقها كده', text: sunnah.meta.how },
    { text: sunnah.text, source: refText(sunnah) },
    ...(sunnah.note ? textBlocks(sunnah.note) : []),
  ]
  const meta = `${count ? `طبّقتها ${toArabicNum(count)} ${count > 2 && count < 11 ? 'مرات' : 'مرة'} · ` : ''}السنة ${pageOf(n, SUNAN.length)}`

  const end = {
    height: PLANT + actionsHeight(meta) + (sunnah.meta.count ? COUNTER : 0),
    node: (
      <>
        <Animated.View
          key={`plant-${stageOf(count)}`}
          entering={done && !reduced ? ZoomIn.duration(duration.verySlow).springify().damping(13) : undefined}
          style={s.plant}
        >
          <Plant kind={sunnah.section} stage={stageOf(count)} size={PLANT - 14} />
        </Animated.View>
        {sunnah.meta.count ? (
          <SunnahCounter
            key={`count-${n}`}
            steps={sunnah.meta.count}
            // Counted to the end is done: ticked, never unticked, by it.
            onDone={() => { if (!done) apply() }}
          />
        ) : null}
        <BookActions
          meta={meta}
          actions={[
            // On the eve there is nothing to have done yet.
            !eve && {
              icon: 'check',
              solid: true,
              done,
              caption: 'طبّقتها',
              label: done ? 'طبّقتها النهارده — اضغط لو عايز تشيل العلامة' : 'طبّقتها',
              onPress: apply,
            },
            !done && !sunnah.meta.occasion && {
              icon: 'bell',
              done: !!reminded,
              caption: reminded ? clockAt(reminded) : 'ذكّرني',
              label: reminded ? `هنفكّرك ${clockAt(reminded)} — اضغط تلغيه` : 'ذكّرني بعدين',
              onPress: () => (reminded ? void cancelRemind() : askRemind(sunnah, timesOf(day), eve)),
            },
            {
              icon: 'favorite',
              done: saved,
              caption: 'المفضلة',
              label: saved ? 'في المفضلة — اضغط تشيلها' : 'أضف للمفضلة',
              onPress: toggleSaved,
            },
          ]}
        />
      </>
    ),
  }

  return <BookReader key={id} book={SUNAN_TITLE} blocks={[...blocks, end]} />
}

function clockAt(at: number) {
  const d = new Date(at)
  return clockText(d.getHours() * 60 + d.getMinutes())
}

/** The plant with the gap under it, and the counter: the room they take on the page. */
const PLANT = 78
const COUNTER = 290

const s = StyleSheet.create({
  plant: { alignSelf: 'center', transformOrigin: 'bottom' },
})
