import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { bookById } from '@/tazkiyahBooks'
import { useMyBook } from '@/store/myBook'
import { useUnlocks, progressOf } from '@/store/unlocks'
import { SurfaceCard } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** Whether the book chosen for the wird has been read to its last chapter. */
export function useMyBookFinished(): boolean {
  const bookId = useMyBook((s) => s.bookId)
  // Finished once every chapter has been marked — the list has gone round
  // once — counting a reader carried over from the old one-a-day calendar.
  const key = bookId ? `mybook:${bookId}` : ''
  const start = useUnlocks((s) => s.startDay[key])
  const marks = useUnlocks((s) => s.marks[key])
  const laps = useUnlocks((s) => s.laps[key])
  const book = bookId ? bookById(bookId) : null
  if (!book) return false
  const p = progressOf(
    { startDay: start == null ? {} : { [key]: start }, marks: marks ? { [key]: marks } : {}, laps: { [key]: laps ?? 0 } },
    key, book.chapters.length,
  )
  return p.lap > 0
}

/** Shown once the chosen book is done: well done, now pick the next one. */
export function BookDoneCard({ title }: { title: string }) {
  const router = useRouter()
  const { colors, radius } = useTokens()
  return (
    <SurfaceCard padding={18} style={{ borderColor: alpha(colors.success, 0.5) }}>
      <View style={s.head}>
        <Icon name="trophy" size={22} color={colors.success} />
        <Text style={[s.title, { color: colors.textPrimary }]}>ما شاء الله، خلّصت {title}</Text>
      </View>
      <Text style={[s.sub, { color: colors.textSecondary }]}>
        اختار كتاب تاني للورد، ويبدأ معاك من أول باب.
      </Text>
      <PressableScale onPress={() => router.push('/mybook/pick' as never)} haptic="Medium" scaleTo={0.97}>
        <View style={[s.btn, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
          <Text style={[s.btnTxt, { color: colors.textOnPrimary }]}>اختار كتاب جديد</Text>
        </View>
      </PressableScale>
    </SurfaceCard>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 15, fontWeight: '800', textAlign: 'left', writingDirection: 'rtl' },
  sub: { fontSize: 13, lineHeight: 22, marginTop: 6, textAlign: 'left', writingDirection: 'rtl' },
  btn: { marginTop: 12, paddingVertical: 13, alignItems: 'center' },
  btnTxt: { fontSize: 14, fontWeight: '700' },
})
