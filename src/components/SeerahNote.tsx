import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { SeerahLesson } from '@/seerah'
import { useReadingStyle } from '@/store/readingPrefs'
import { VINTAGE } from '@/theme/vintage'
import { BookLabel } from '@/components/BookScreen'

/**
 * The reader's note at the end of a seerah chapter: «ببساطة», «هتستفاد إيه» and
 * «طبّقها في حياتك» — set as a margin note on the same paper (a gold rule down
 * the reading side, no card), sized with the reader's own text size.
 */
export function SeerahNote({ lesson }: { lesson: SeerahLesson }) {
  const r = useReadingStyle()
  const size = r.fontSize
  const body = {
    color: VINTAGE.ink,
    fontFamily: r.fontFamily,
    fontSize: size,
    lineHeight: r.lineHeight,
  }

  return (
    <View style={[s.note, { borderColor: VINTAGE.divider }]}>
      <Label>ببساطة</Label>
      <Text selectable style={[s.text, body]}>{lesson.plain}</Text>

      <Label>هتستفاد إيه</Label>
      <Text selectable style={[s.text, body]}>{lesson.benefit}</Text>

      {lesson.apply.length ? (
        <>
          <Label>طبّقها في حياتك</Label>
          {lesson.apply.map((a, i) => (
            <View key={i} style={s.item}>
              <View style={[s.diamond, { borderColor: VINTAGE.accent, marginTop: Math.round(size * 0.75) }]} />
              <Text selectable style={[s.text, s.flex, body]}>{a}</Text>
            </View>
          ))}
        </>
      ) : null}
    </View>
  )
}

const Label = BookLabel

const s = StyleSheet.create({
  flex: { flex: 1 },
  note: { borderStartWidth: 2, paddingStart: 12, paddingVertical: 2, gap: 2, marginTop: 14, marginBottom: 4 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  item: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  diamond: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },
})
