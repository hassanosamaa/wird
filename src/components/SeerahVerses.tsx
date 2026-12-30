import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { SeerahVerse } from '@/seerah'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useReadingStyle } from '@/store/readingPrefs'
import { BODY_LEADING, BOOK_PT, VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * «من القرآن» under a seerah section: each verse connected to the event, in
 * Amiri Bold on the warm tan of a quotation, with its place in small Cairo
 * and one line on how it connects. A tap
 * opens the mushaf on it, for what comes before and after and its tafsir.
 */
export function SeerahVerses({ verses }: { verses: SeerahVerse[] }) {
  const router = useRouter()
  const r = useReadingStyle()
  if (!verses.length) return null

  return (
    <View style={s.wrap}>
      <Text style={[s.label, { color: VINTAGE.secondary, fontSize: r.pt(BOOK_PT.label), lineHeight: Math.round(r.pt(BOOK_PT.label) * 1.7) }]}>من القرآن</Text>
      {verses.map((v, i) => {
        const where = v.from === v.to
          ? `${v.name}: ${toArabicNum(v.from)}`
          : `${v.name}: ${toArabicNum(v.from)}–${toArabicNum(v.to)}`
        return (
          <PressableScale
            key={i}
            onPress={() => router.push(`/quran/${v.surah}?ayah=${v.from}` as never)}
            haptic="Light"
            scaleTo={0.98}
          >
            <View style={[s.verse, { backgroundColor: VINTAGE.quoteBg }]}>
              <Text
                selectable
                style={[s.text, {
                  color: VINTAGE.ink,
                  fontFamily: r.boldFamily,
                  fontSize: r.pt(BOOK_PT.quote),
                  lineHeight: Math.round(r.pt(BOOK_PT.quote) * BODY_LEADING),
                }]}
              >
                ﴿{v.text}﴾
              </Text>
              <View style={s.meta}>
                <Icon name="mushaf" size={13} color={VINTAGE.muted} />
                <Text style={[s.where, { color: VINTAGE.muted, fontSize: r.pt(BOOK_PT.ref) }]}>{where}</Text>
                <Text style={[s.open, { color: VINTAGE.muted, fontSize: r.pt(BOOK_PT.ref) }]}>· افتحها في المصحف</Text>
              </View>
              {v.note ? (
                <Text style={[s.note, { color: VINTAGE.ink, fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: r.lineHeight }]}>{v.note}</Text>
              ) : null}
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { gap: 8, marginTop: 14 },
  label: { fontFamily: VINTAGE_FONTS.amiriBold, textAlign: 'left' },
  verse: { gap: 4, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  where: { fontFamily: VINTAGE_FONTS.ui },
  open: { fontFamily: VINTAGE_FONTS.ui },
  note: { textAlign: 'left', writingDirection: 'rtl' },
})
