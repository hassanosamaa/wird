import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { sciEntry, toArabicNum } from '@/sciences'
import { useSciBook } from '@/sciences/useBook'
import { SCI_FONTS, evidenceText, useSciLook } from '@/sciences/interactive'
import { EvidenceSheet, SciButton, rtl } from '@/components/sciences/SciParts'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { PressableScale } from '@/components/PressableScale'
import { EmptyState, Screen, ScreenHeader } from '@/components/ui'
import { useChapterOpen, useSciences } from '@/store/sciences'

/**
 * «مراجعتي», at a chapter's end: each idea and how it was left — فهمتها،
 * للمراجعة، لم تُحدَّد — «ابدأ المراجعة» opening the first that needs it,
 * the evidence kept in «دفتري», and the way on to the next chapter.
 */
export default function ReviewScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { book: bookId, chapter: chapterId } = useLocalSearchParams<{ book: string; chapter: string }>()
  const id = String(bookId)
  const entry = sciEntry(id)
  const book = useSciBook(id)
  const c = useSciLook()
  const night = useSciences((s) => s.night)
  const progress = useSciences((s) => s.books[id])
  const isOpen = useChapterOpen(id)
  const [sheet, setSheet] = useState<string | null>(null)
  const [locked, setLocked] = useState<string | null>(null)

  const ci = book?.chapters.findIndex((x) => x.id === chapterId) ?? -1
  const chapter = book?.chapters[ci]
  if (!entry || !book || !chapter) {
    return (
      <Screen>
        <ScreenHeader title="مراجعتي" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الباب" />
      </Screen>
    )
  }
  const marks = progress?.marks ?? {}
  const target = chapter.lessons.find((l) => marks[l.id] === 'again') ?? chapter.lessons.find((l) => !marks[l.id])
  const next = book.chapters[ci + 1]
  const open = (lessonId: string) => router.push(`/sciences/${id}/${lessonId}` as never)
  const goNext = () => {
    if (!next) router.dismissTo(`/sciences/${id}` as never)
    else if (!isOpen(next.order)) setLocked(next.title)
    else router.replace(`/sciences/${id}/${next.lessons[0].id}` as never)
  }

  // «دفتري»: the evidence kept, wherever in the book it was.
  const notes = (progress?.notebook ?? []).flatMap((key) => {
    const [lessonId, i] = key.split('#')
    const l = book.chapters.flatMap((x) => x.lessons).find((x) => x.id === lessonId)
    const e = l?.evidence?.[Number(i)]
    return e ? [{ key, e }] : []
  })
  const sheetNote = notes.find((n) => n.key === sheet)

  return (
    <View style={[s.fill, { backgroundColor: c.bg }]}>
      <StatusBar style={night ? 'light' : 'dark'} />
      <View style={[s.head, { paddingTop: insets.top + 6, borderBottomColor: c.line }]}>
        <SciButton kind="quiet" icon="arrowRight" onPress={() => router.back()} accessibilityLabel="رجوع" />
        <View style={s.flex}>
          <Text style={[rtl, s.headTitle, { color: c.text }]} numberOfLines={1}>{chapter.title}</Text>
          <Text style={[rtl, s.meta, { color: c.muted }]}>الباب {toArabicNum(chapter.order)}، نهاية الباب</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.body}>
        <Text style={[rtl, s.title, { color: c.primary }]}>مراجعتي</Text>
        <Text style={[rtl, s.ui, { color: c.muted }]}>هذه أفكار الباب. ابدأ بما علّمت أنك تحتاج إلى الرجوع إليه.</Text>

        <View style={[s.list, { borderTopColor: c.line }]}>
          {chapter.lessons.map((l) => {
            const m = marks[l.id]
            const label = m === 'got' ? 'فهمتها' : m === 'again' ? 'للمراجعة' : 'لم تُحدَّد'
            return (
              <PressableScale key={l.id} onPress={() => open(l.id)} scaleTo={0.99} accessibilityLabel={`${l.title}، ${label}`}>
                <View style={[s.row, { borderBottomColor: c.line }]}>
                  <Text style={[rtl, s.rowTitle, { color: c.text }]}>{l.title}</Text>
                  <View
                    style={[
                      s.pill,
                      m === 'again' && { backgroundColor: c.primary },
                      m === 'got' && { backgroundColor: c.card },
                      !m && { borderWidth: 1, borderColor: c.control },
                    ]}
                  >
                    <Text style={[s.pillText, { color: m === 'again' ? c.onPrimary : m === 'got' ? c.text : c.muted }]}>{label}</Text>
                  </View>
                </View>
              </PressableScale>
            )
          })}
        </View>

        <SciButton
          label="ابدأ المراجعة"
          disabled={!target}
          onPress={() => target && open(target.id)}
        />
        {!target ? <Text style={[s.center, s.small, { color: c.muted }]}>فهمت كل أفكار هذا الباب.</Text> : null}
        {chapter.journey ? (
          <SciButton kind="quiet" label="أعد رحلة الباب" onPress={() => router.push(`/sciences/${id}/journey?chapter=${chapter.id}` as never)} />
        ) : null}

        <Text style={[rtl, s.section, { color: c.primary }]}>دفتري</Text>
        {notes.length ? (
          notes.map((n) => (
            <PressableScale key={n.key} onPress={() => setSheet(n.key)} scaleTo={0.99} accessibilityLabel={`${n.e.text}، ${n.e.reference}`}>
              <View style={[s.note, { backgroundColor: c.card }]}>
                <Text style={[rtl, { color: n.e.type === 'quran' ? c.ayah : c.text, fontFamily: n.e.type === 'quran' ? SCI_FONTS.quran : SCI_FONTS.body, fontSize: 18, lineHeight: 34 }]} numberOfLines={2}>
                  {evidenceText(n.e)}
                </Text>
                <Text style={[rtl, s.small, { color: c.muted }]}>{n.e.reference}</Text>
              </View>
            </PressableScale>
          ))
        ) : (
          <Text style={[rtl, s.small, { color: c.muted }]}>لم تحفظ دليلًا بعد. افتح أي دليل واضغط «احفظ في دفتري».</Text>
        )}
      </ScrollView>

      <View style={[s.foot, { paddingBottom: insets.bottom + 12, borderTopColor: c.line }]}>
        <SciButton kind="outline" label={next ? `الباب التالي: ${next.title}` : 'أتممت الكتاب'} onPress={goNext} />
      </View>

      <EvidenceSheet
        book={id}
        lessonId={sheet?.split('#')[0] ?? ''}
        index={Number(sheet?.split('#')[1] ?? 0)}
        e={sheetNote?.e}
        onClose={() => setSheet(null)}
      />
      <BuyBookSheet entry={entry} chapter={locked} onClose={() => setLocked(null)} />
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  headTitle: { fontFamily: SCI_FONTS.uiBold, fontSize: 16 },
  meta: { fontFamily: SCI_FONTS.ui, fontSize: 12 },
  body: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 32, gap: 14 },
  title: { fontFamily: SCI_FONTS.bodyBold, fontSize: 32, lineHeight: 54 },
  ui: { fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 26 },
  small: { fontFamily: SCI_FONTS.ui, fontSize: 13, lineHeight: 22 },
  center: { textAlign: 'center' },
  list: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowTitle: { flex: 1, fontFamily: SCI_FONTS.body, fontSize: 20, lineHeight: 34 },
  pill: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  section: { fontFamily: SCI_FONTS.uiBold, fontSize: 15, marginTop: 14 },
  note: { borderRadius: 16, padding: 14, gap: 4 },
  foot: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
})
