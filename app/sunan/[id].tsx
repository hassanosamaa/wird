import React, { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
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
import {
  BookHeading, BookLabel, BookMeta, BookPaper, BookQuote, BookScreen, BookText, VintageButton,
} from '@/components/BookScreen'
import { ReadingPrefsAction } from '@/components/ReadingPrefs'
import { SaveSource } from '@/components/SaveSheet'
import { Plant } from '@/components/sunan/Plant'
import { SunnahCounter } from '@/components/sunan/SunnahCounter'
import { SunnahShareCard } from '@/components/sunan/SunnahShareCard'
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
  const [sharing, setSharing] = useState(false)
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

  return (
    <BookScreen>
      <SaveSource value={{ kind: 'sunnah', source, route }}>
        <ScreenHeader title={sunnah.name} subtitle={whenOf(sunnah)} right={<ReadingPrefsAction />} />
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <Animated.View
            key={`plant-${stageOf(count)}`}
            entering={done && !reduced ? ZoomIn.duration(duration.verySlow).springify().damping(13) : undefined}
            style={s.plant}
          >
            <Plant kind={sunnah.section} stage={stageOf(count)} size={96} />
          </Animated.View>

          <BookPaper>
            <View style={s.paper}>
              <BookHeading big>{sunnah.title}</BookHeading>
              <BookLabel>طبّقها كده</BookLabel>
              <BookText>{sunnah.meta.how}</BookText>
              <BookQuote source={refText(sunnah)}>{sunnah.text}</BookQuote>
              {sunnah.note ? <BookText>{sunnah.note}</BookText> : null}
            </View>
          </BookPaper>

          {sunnah.meta.count ? (
            <SunnahCounter
              key={`count-${n}`}
              steps={sunnah.meta.count}
              // Counted to the end is done: ticked, never unticked, by it.
              onDone={() => { if (!done) apply() }}
            />
          ) : null}

          {/* On the eve there is nothing to have done yet. */}
          {eve ? null : (
            <VintageButton
              solid={!done}
              done={done}
              icon="check"
              label={done ? 'طبّقتها النهارده — اضغط لو عايز تشيل العلامة' : 'طبّقتها'}
              onPress={apply}
            />
          )}
          {done || sunnah.meta.occasion ? null : (
            <VintageButton
              icon="bell"
              done={!!reminded}
              label={reminded ? `هنفكّرك ${clockAt(reminded)} — اضغط تلغيه` : 'ذكّرني بعدين'}
              onPress={() => (reminded ? void cancelRemind() : askRemind(sunnah, timesOf(day), eve))}
            />
          )}
          <VintageButton icon="share" label="شارك السنة كصورة" onPress={() => setSharing(true)} />
          <VintageButton icon="favorite" done={saved} label={saved ? 'في المفضلة — اضغط تشيلها' : 'أضف للمفضلة'} onPress={toggleSaved} />

          <BookMeta center>
            {count ? `طبّقتها ${toArabicNum(count)} ${count > 2 && count < 11 ? 'مرات' : 'مرة'} · ` : ''}
            السنة {toArabicNum(n)} من {toArabicNum(SUNAN.length)}
          </BookMeta>
        </ScrollView>
        <SunnahShareCard sunnah={sunnah} visible={sharing} onClose={() => setSharing(false)} />
      </SaveSource>
    </BookScreen>
  )
}

function clockAt(at: number) {
  const d = new Date(at)
  return clockText(d.getHours() * 60 + d.getMinutes())
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 12 },
  plant: { alignSelf: 'center', transformOrigin: 'bottom' },
  paper: { gap: 10 },
})
