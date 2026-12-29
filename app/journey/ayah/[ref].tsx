import React, { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated'
import { Body, Btn, Field, Head, JourneyPage, Pane, Reveal, Small, Title } from '@/components/journey/kit'
import { AyahPaper, Quote, Tafsir } from '@/components/journey/SourceBlock'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { showAlert } from '@/components/AppAlert'
import { duration } from '@/animations/motion'
import { useApi } from '@/hooks/useApi'
import { useAyahVoice } from '@/hooks/useAyahVoice'
import { livedAyah } from '@/journey/data/ayat'
import { mushafAyah, type AyahSource } from '@/journey/sources'
import { toArabicNum } from '@/memorizeMap'
import { core, fold } from '@/quranSearch'
import { SEERAH, versesFor } from '@/seerah'
import { getSimpleSurah } from '@/services/simpleTafsir'
import { useJourney } from '@/store/journey'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { VINTAGE_FONTS } from '@/theme/vintage'

/** How long one word waits for the one before it. */
const STEP = 420

/** The browser drops `direction` from a style, and would lay the words out backwards without this. */
const WEB_RTL = Platform.OS === 'web' ? ({ dir: 'rtl' } as object) : null

interface Word { text: string; ayah: number }

/** The words of the ayat; a pause mark standing alone goes with the word before it. */
function wordsOf(src: AyahSource): Word[] {
  const out: Word[] = []
  src.ayat.forEach((t, i) => t.split(/\s+/).forEach((w) => {
    if (/[ء-ي]/.test(w)) out.push({ text: w, ayah: src.from + i })
    else if (out.length) out[out.length - 1].text += ` ${w}`
  }))
  return out
}

/** «الميسّر في غريب القرآن» for one ayah: each phrase it explains, with its meaning. */
const glossesOf = (text: string) =>
  [...text.matchAll(/﴿([^﴾]+)﴾\s*[:：]?\s*([^\n﴿]+)/g)].map((m) => ({
    words: fold(m[1]).split(' ').map(core), phrase: m[1].trim(), meaning: m[2].trim(),
  }))

/** Where the seerah's own list ties this ayah to a moment, for the ayat not chosen by hand. */
function momentOf(src: AyahSource) {
  for (let c = 0; c < SEERAH.length; c++) {
    for (let i = 0; i < SEERAH[c].sections.length; i++) {
      const v = versesFor(c, i).find((x) => x.surah === src.surah && x.from <= src.to && x.to >= src.from)
      if (v) return { ref: `s:${c}:${i}` as const, link: v.note }
    }
  }
  return null
}

export default function LiveOneAyahScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>()
  const [surah, from, to = from] = (ref ?? '').split('-').map(Number)
  const src = useMemo(() => mushafAyah(surah, from, to), [surah, from, to])
  if (!src) {
    return <Screen><ScreenHeader title="عِش مع آية" /><EmptyState icon="mushaf" title="ما لقيناش الآية" hint="ارجع واختار آية تانية." /></Screen>
  }
  return <Live key={ref} src={src} />
}

function Live({ src }: { src: AyahSource }) {
  const { colors, radius, typography } = useTokens()
  const reduced = useReducedMotion()
  const size = useQuranStore((q) => q.fontSize)
  const key = `q:${src.surah}:${src.from}${src.to > src.from ? `-${src.to}` : ''}`
  const lived = livedAyah(key)
  const words = useMemo(() => wordsOf(src), [src])
  const [shown, setShown] = useState(reduced ? words.length : 1)
  const [word, setWord] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  const save = useJourney((s) => s.saveTadabbur)
  const story = useMemo(() => lived?.story ?? momentOf(src), [lived, src])
  const voice = useAyahVoice(() => showAlert('التلاوة ما اشتغلتش', 'اتأكد من النت وجرّب تاني.'))
  // Only for an ayah whose words are not explained here already.
  const hard = useApi(async () => (lived ? null : getSimpleSurah('words', src.surah)), [src.surah, !lived])

  useEffect(() => {
    if (shown >= words.length) return
    const t = setTimeout(() => setShown((n) => n + 1), STEP)
    return () => clearTimeout(t)
  }, [shown, words.length])

  const meaning = (i: number): string => {
    if (lived) return lived.words[i]
    if (hard.loading) return 'بنجيب المعنى…'
    if (!hard.data) return 'المعنى محتاج نت أول مرة. التفسير تحت.'
    const w = core(fold(words[i].text))
    const hit = glossesOf(hard.data[words[i].ayah] ?? '').find((g) => g.words.includes(w))
    return hit ? (hit.words.length > 1 ? `﴿${hit.phrase}﴾: ${hit.meaning}` : hit.meaning) : 'مش من غريب القرآن. معناها في التفسير تحت.'
  }

  const v = voice.session
  const listen = () => {
    if (!v) void voice.playSurah(src.surah, { from: src.from, to: src.to })
    else if (v.paused) voice.resume()
    else voice.pause()
  }

  return (
    <JourneyPage title={lived?.title ?? 'عِش مع آية'} meta={src.cite}>
      <Pane>
        <AyahPaper>
          <View style={s.words} {...WEB_RTL}>
            {words.map((w, i) => {
              const on = word === i
              const end = i === words.length - 1 || words[i + 1].ayah !== w.ayah
              // Room is kept for the words to come, so the ayah does not jump as it is written.
              if (i >= shown) return <Text key={i} style={[s.word, s.hidden, { fontSize: size, lineHeight: size * 2 }]}>{w.text}{end ? ` ﴿${toArabicNum(w.ayah)}﴾` : ''}</Text>
              return (
                <Animated.View key={i} entering={reduced ? undefined : FadeIn.duration(duration.slow)}>
                  <Pressable onPress={() => setWord(on ? null : i)} accessibilityRole="button" accessibilityLabel={`معنى ${w.text}`} accessibilityState={{ selected: on }}
                    style={{ borderRadius: radius.sm, backgroundColor: on ? alpha(colors.quranOrnament, 0.2) : 'transparent' }}>
                    <Text style={[s.word, { color: colors.quranText, fontSize: size, lineHeight: size * 2 }]}>
                      {w.text}{end ? <Text style={[s.face, { color: colors.quranOrnament }]}>{` ﴿${toArabicNum(w.ayah)}﴾`}</Text> : null}
                    </Text>
                  </Pressable>
                </Animated.View>
              )
            })}
          </View>
        </AyahPaper>
        {word != null ? (
          <Reveal key={word}>
            <Text style={[s.pick, { color: colors.primary, fontFamily: VINTAGE_FONTS.quran, fontSize: typography.title }]}>{words[word].text}</Text>
            <Body>{meaning(word)}</Body>
          </Reveal>
        ) : <Small>{shown < words.length ? 'اقرا مع كل كلمة وهي بتظهر…' : 'دوس على أي كلمة تعرف معناها.'}</Small>}
        <Btn label={v?.loading ? 'بنجهّز التلاوة…' : v && !v.paused ? 'وقّف التلاوة' : 'اسمع التلاوة'} icon={v && !v.paused ? 'pause' : 'play'} onPress={listen} />
      </Pane>

      <Head title="التفسير" />
      <Pane><Tafsir surah={src.surah} from={src.from} to={src.to} /></Pane>

      {story ? (
        <>
          <Head title="موقف مرتبط بيها" />
          <Pane><Small>{story.link}</Small><Quote at={story.ref} /></Pane>
        </>
      ) : null}
      {lived?.hadith ? <><Head title="حديث معاها" /><Pane><Quote at={lived.hadith} /></Pane></> : null}

      <Head title="كيف تطبق هذه الآية في حياتك؟" />
      <Pane>
        <Title>{lived?.ask ?? 'إيه حاجة واحدة هتتغيّر النهارده بسبب الآية دي؟'}</Title>
        <Field value={text} onChangeText={(t) => { setText(t); setSaved(false) }} placeholder="اكتب تدبّرك بكلامك…" />
        {saved ? <Small>اتحفظ. هتلاقيه في «تدبّراتي».</Small> : null}
        <Btn kind="primary" label="احفظ التدبّر" disabled={!text.trim()} onPress={() => { save(key, text.trim()); setText(''); setSaved(true) }} />
        <Small>التدبّر خواطرك انت، مش تفسير. لو عندك سؤال في معنى الآية ارجع للتفسير.</Small>
      </Pane>
    </JourneyPage>
  )
}

const s = StyleSheet.create({
  face: { fontFamily: VINTAGE_FONTS.quran },
  // Its own direction, not the app's: that one is not yet forced on a first run, and an ayah must never read backwards.
  words: { direction: 'rtl', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  word: { fontFamily: VINTAGE_FONTS.quran, paddingHorizontal: 5, writingDirection: 'rtl' },
  hidden: { opacity: 0 },
  pick: { textAlign: 'left', lineHeight: 52 },
})
