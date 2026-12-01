import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { SeerahVerse } from '@/seerah'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useReadingStyle } from '@/store/readingPrefs'
import { VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * «من القرآن» under a seerah section: each verse connected to the event, in
 * the headings' red, with its place and one line on how it connects. A tap
 * opens the mushaf on it, for what comes before and after and its tafsir.
 */
export function SeerahVerses({ verses }: { verses: SeerahVerse[] }) {
  const router = useRouter()
  const r = useReadingStyle()
  if (!verses.length) return null

  return (
    <View style={[s.wrap, { borderColor: VINTAGE.divider }]}>
      <Text style={[s.label, { color: VINTAGE.accent }]}>من القرآن</Text>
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
            <View style={s.verse}>
              <Text
                selectable
                style={[s.text, {
                  color: VINTAGE.heading,
                  fontFamily: r.boldFamily,
                  fontSize: r.fontSize + 1,
                  lineHeight: Math.round((r.fontSize + 1) * 1.95),
                }]}
              >
                ﴿{v.text}﴾
              </Text>
              <View style={s.meta}>
                <Icon name="mushaf" size={13} color={VINTAGE.accent} />
                <Text style={[s.where, { color: VINTAGE.accent }]}>{where}</Text>
                <Text style={[s.open, { color: VINTAGE.secondary }]}>· افتحها في المصحف</Text>
              </View>
              {v.note ? (
                <Text style={[s.note, { color: VINTAGE.secondary, fontFamily: r.fontFamily }]}>{v.note}</Text>
              ) : null}
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { borderStartWidth: 2, paddingStart: 12, paddingVertical: 2, gap: 6, marginTop: 14 },
  label: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 13, lineHeight: 20, textAlign: 'left' },
  verse: { gap: 4, paddingVertical: 2 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  where: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 12.5 },
  open: { fontFamily: VINTAGE_FONTS.ui, fontSize: 12 },
  note: { fontSize: 15, lineHeight: 26, textAlign: 'left', writingDirection: 'rtl' },
})
