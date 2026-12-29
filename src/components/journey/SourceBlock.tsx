import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getAyahTafsir } from '@/quranApi'
import { getEasyAyah } from '@/services/easyTafsir'
import { PressableScale } from '@/components/PressableScale'
import { Btn, Body, List, Pane, Small, Title } from '@/components/journey/kit'
import { useApi } from '@/hooks/useApi'
import { sourceOf, type AyahSource, type StorySource } from '@/journey/sources'
import type { Ref } from '@/journey/types'
import { toArabicNum } from '@/memorizeMap'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { VINTAGE_FONTS } from '@/theme/vintage'

/** An ayah on the mushaf's own paper, in the reader's own size. */
export function AyahPaper({ children }: { children: React.ReactNode }) {
  const { colors, radius, spacing } = useTokens()
  return (
    <View style={{ backgroundColor: colors.quranPaper, borderColor: colors.quranPaperBorder, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md }}>
      {children}
    </View>
  )
}

export function AyahText({ source }: { source: AyahSource }) {
  const { colors } = useTokens()
  const size = useQuranStore((q) => q.fontSize)
  return (
    <AyahPaper>
      <Text style={[s.ayah, { color: colors.quranText, fontSize: size, lineHeight: size * 2.1 }]}>
        {source.ayat.map((t, i) => (
          // The face again on each: the app gives any Text without one the interface's own.
          <Text key={i} style={s.face}>{t} <Text style={[s.face, { color: colors.quranOrnament }]}>﴿{toArabicNum(source.from + i)}﴾</Text>{i < source.ayat.length - 1 ? ' ' : ''}</Text>
        ))}
      </Text>
    </AyahPaper>
  )
}

/** Where words are from; pressed, it opens the page that holds them. */
function Cite({ text, href }: { text: string; href?: string }) {
  const router = useRouter()
  const { colors, typography } = useTokens()
  const line = <Text style={[s.cite, { color: href ? colors.primary : colors.textSecondary, fontSize: typography.caption }]}>{text}</Text>
  if (!href) return line
  return (
    <PressableScale onPress={() => router.push(href as never)} scaleTo={0.98} accessibilityLabel={`افتح ${text}`}>
      <View style={s.citeTap}>{line}</View>
    </PressableScale>
  )
}

/** An ayah or a hadith with its source under it, inside a card. */
export function Quote({ at }: { at: Ref }) {
  const { colors, typography } = useTokens()
  const src = sourceOf(at)
  if (!src) return null
  if (src.kind === 'story') return <Story source={src} />
  return (
    <View style={s.quote}>
      {src.kind === 'ayah'
        ? <AyahText source={src} />
        : <Text style={[s.hadith, { color: colors.textPrimary, fontFamily: typography.arabicBook, fontSize: typography.bodyLarge }]}>{src.text}</Text>}
      <Cite text={src.cite} href={src.href} />
    </View>
  )
}

export const QuotePane = ({ at }: { at: Ref }) => <Pane><Quote at={at} /></Pane>

/** Several on one card, a hairline between them. */
export const Quotes = ({ refs }: { refs: Ref[] }) => (
  <List>{refs.map((r) => <View key={r} style={s.among}><Quote at={r} /></View>)}</List>
)

function Story({ source }: { source: StorySource }) {
  const { colors, typography } = useTokens()
  return (
    <View style={s.quote}>
      {source.title ? <Title>{source.title}</Title> : null}
      {source.paragraphs.map((p, i) => (
        <Text key={i} style={[s.hadith, { color: colors.textPrimary, fontFamily: typography.arabicBook, fontSize: typography.bodyLarge }]}>{p}</Text>
      ))}
      <Cite text={source.cite} href={source.href} />
    </View>
  )
}

/**
 * The tafsir of an ayah or a few: al-Muyassar, from the phone where it is
 * downloaded, else the network. With neither, the app's own simple
 * explanation stands in, and is named as that.
 */
async function readTafsir(surah: number, from: number, to: number) {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  try {
    const rows = await Promise.all(nums.map((n) => getAyahTafsir(surah, n)))
    // Ayat explained together carry the same words each: said once.
    if (rows.every(Boolean)) return { name: 'التفسير الميسّر', rows: [...new Set(rows)] }
  } catch { /* no network, and not downloaded */ }
  const rows = (await Promise.all(nums.map((n) => getEasyAyah(surah, n)))).map((x) => x?.t ?? '').filter(Boolean)
  if (!rows.length) throw new Error('no tafsir')
  return { name: 'شرح مبسّط من التطبيق — افتح النت عشان تقرا التفسير الميسّر', rows }
}

export function Tafsir({ surah, from, to }: { surah: number; from: number; to: number }) {
  const [tries, setTries] = useState(0)
  const { data, loading, error } = useApi(() => readTafsir(surah, from, to), [surah, from, to, tries])
  if (loading) return <Small>بنجيب التفسير…</Small>
  if (error || !data) return <Btn label="التفسير ما اتحمّلش. جرّب تاني" icon="repeat" onPress={() => setTries((n) => n + 1)} />
  return (
    <View style={s.quote}>
      {data.rows.map((t, i) => <Body key={i}>{t}</Body>)}
      <Small>{data.name}</Small>
    </View>
  )
}

/** An ayah in a card, its tafsir a tap away. */
export function AyahPane({ at }: { at: Ref }) {
  const [open, setOpen] = useState(false)
  const src = sourceOf(at)
  if (src?.kind !== 'ayah') return null
  return (
    <Pane>
      <Quote at={at} />
      {open ? <Tafsir surah={src.surah} from={src.from} to={src.to} /> : <Btn label="اقرا التفسير" icon="tafsir" onPress={() => setOpen(true)} />}
    </Pane>
  )
}

const s = StyleSheet.create({
  face: { fontFamily: VINTAGE_FONTS.quran },
  quote: { gap: 8 },
  among: { paddingVertical: 12 },
  ayah: { fontFamily: VINTAGE_FONTS.quran, textAlign: 'center', writingDirection: 'rtl' },
  hadith: { lineHeight: 31, textAlign: 'left', writingDirection: 'rtl' },
  cite: { lineHeight: 19, textAlign: 'left', writingDirection: 'rtl', fontWeight: '600' },
  citeTap: { minHeight: 44, justifyContent: 'center' },
})
