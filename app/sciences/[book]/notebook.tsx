import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { toArabicNum } from '@/sciences'
import { useSciBook } from '@/sciences/useBook'
import type { Chapter, Lesson } from '@/sciences/types'
import { glass, SCI_FONTS, useSciLook, type SciLook } from '@/sciences/interactive'
import { GlassBackdrop, SciButton, rtl } from '@/components/sciences/SciParts'
import { Icon } from '@/components/Icons'
import { useSciProgress, useSciences } from '@/store/sciences'

/**
 * «دفتري»: what the reader wrote and did in one book, chapter by chapter —
 * their answers to «وقفة تدبّر», the tasks and practice they ticked. Each
 * entry opens its chapter at its lesson. All of it lives on the phone.
 */
export default function SciNotebook() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { book: id } = useLocalSearchParams<{ book: string }>()
  const book = useSciBook(String(id))
  const progress = useSciProgress(String(id))
  const c = useSciLook()
  const night = useSciences((st) => st.night)

  const tasks = new Set(progress.tasks)
  const practice = new Set(progress.practice ?? [])
  const pages = (book?.chapters ?? [])
    .map((ch) => ({
      ch,
      notes: ch.lessons.filter((l) => l.reflection && progress.reflections[l.id]?.trim()),
      done: ch.lessons.filter((l) => l.task && tasks.has(l.id)),
      applied: (ch.practice ?? []).filter((_, i) => practice.has(`${ch.id}#${i}`)),
      kept: (progress.quotes ?? []).flatMap((q) => {
        const lesson = ch.lessons.find((l) => l.id === q.lesson)
        return lesson ? [{ q, lesson }] : []
      }),
    }))
    .filter((p) => p.notes.length || p.done.length || p.applied.length || p.kept.length)

  const open = (lesson: Lesson) => router.push(`/sciences/${id}/${lesson.id}` as never)

  return (
    <View style={[s.fill, { backgroundColor: c.bg }]}>
      <GlassBackdrop />
      <StatusBar style={night ? 'light' : 'dark'} />
      <View style={[s.head, { paddingTop: insets.top + 8 }]}>
        <SciButton kind="quiet" icon="x" onPress={() => router.back()} accessibilityLabel="إغلاق الدفتر" />
        <View style={s.flex}>
          <Text style={[rtl, s.title, { color: c.primary }]}>دفتري</Text>
          <Text style={[rtl, s.sub, { color: c.muted }]}>{book?.book.title} · محفوظ على جهازك</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        {pages.length === 0 ? (
          <View style={[s.empty, glass(c)]}>
            <Text style={[rtl, s.emptyTitle, { color: c.text }]}>الدفتر لسه فاضي</Text>
            <Text style={[rtl, s.text, { color: c.muted }]}>
              اللي تكتبه في «وقفة تدبّر»، والمهام و«طبّقها» اللي تعلّم عليها، والجمل اللي تحفظها بضغطة طويلة وانت بتقرا، هتلاقيها هنا مترتبة بالأبواب.
            </Text>
          </View>
        ) : (
          pages.map(({ ch, notes, done, applied, kept }) => (
            <Page key={ch.id} ch={ch} c={c}>
              {kept.map(({ q, lesson }) => (
                <Entry key={`q${q.id}`} c={c} kind="جملة احتفظت بها" lesson={lesson} onOpen={open}>
                  <Text selectable style={[s.quote, { color: c.text, borderStartColor: c.gold }]}>{q.text}</Text>
                  <Pressable
                    onPress={() => useSciences.getState().removeQuote(String(id), q.id)}
                    accessibilityRole="button"
                    accessibilityLabel="احذف الجملة من الدفتر"
                    style={s.remove}
                  >
                    <Text style={[s.removeText, { color: c.muted }]}>احذفها</Text>
                  </Pressable>
                </Entry>
              ))}
              {notes.map((l) => (
                <Entry key={`n${l.id}`} c={c} kind="وقفة تدبّر" lesson={l} onOpen={open}>
                  <Text style={[rtl, s.ask, { color: c.muted }]}>{l.reflection}</Text>
                  <Text selectable style={[rtl, s.answer, { color: c.text }]}>{progress.reflections[l.id]}</Text>
                </Entry>
              ))}
              {done.map((l) => (
                <Entry key={`t${l.id}`} c={c} kind="مهمة أنجزتها" lesson={l} onOpen={open} ticked>
                  <Text style={[rtl, s.text, { color: c.text }]}>{l.task}</Text>
                </Entry>
              ))}
              {applied.map((t, i) => (
                <Entry key={`p${i}`} c={c} kind="طبّقتها" lesson={ch.lessons[ch.lessons.length - 1]} onOpen={open} ticked>
                  <Text style={[rtl, s.text, { color: c.text }]}>{t}</Text>
                </Entry>
              ))}
            </Page>
          ))
        )}
      </ScrollView>
    </View>
  )
}

function Page({ ch, c, children }: { ch: Chapter; c: SciLook; children: React.ReactNode }) {
  return (
    <View style={s.page}>
      <Text style={[rtl, s.chapter, { color: c.goldText }]}>الباب {toArabicNum(ch.order)}</Text>
      <Text style={[rtl, s.chapterTitle, { color: c.text }]}>{ch.title}</Text>
      {children}
    </View>
  )
}

function Entry({ c, kind, lesson, onOpen, ticked, children }: {
  c: SciLook; kind: string; lesson: Lesson; onOpen: (l: Lesson) => void; ticked?: boolean; children: React.ReactNode
}) {
  return (
    <Pressable
      onPress={() => onOpen(lesson)}
      accessibilityRole="button"
      accessibilityHint={`يفتح درس ${lesson.title}`}
      style={[s.entry, glass(c)]}
    >
      <View style={s.entryHead}>
        {ticked ? <Icon name="check" size={14} color={c.primary} /> : null}
        <Text style={[rtl, s.kind, { color: c.primary }]}>{kind}</Text>
        <Text style={[s.from, { color: c.muted }]} numberOfLines={1}>{lesson.title}</Text>
      </View>
      {children}
    </Pressable>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingBottom: 8 },
  title: { fontFamily: SCI_FONTS.bodyBold, fontSize: 28, lineHeight: 46 },
  sub: { fontFamily: SCI_FONTS.ui, fontSize: 13 },
  body: { paddingHorizontal: 20, gap: 28, paddingTop: 8 },
  page: { gap: 10 },
  chapter: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  chapterTitle: { fontFamily: SCI_FONTS.bodyBold, fontSize: 21, lineHeight: 36, marginBottom: 2 },
  entry: { borderRadius: 16, padding: 14, gap: 6 },
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kind: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  from: { flex: 1, fontFamily: SCI_FONTS.ui, fontSize: 12, textAlign: 'right' },
  ask: { fontFamily: SCI_FONTS.ui, fontSize: 14, lineHeight: 24 },
  answer: { fontFamily: SCI_FONTS.body, fontSize: 19, lineHeight: 34 },
  text: { fontFamily: SCI_FONTS.ui, fontSize: 15.5, lineHeight: 27 },
  quote: { fontFamily: SCI_FONTS.body, fontSize: 19, lineHeight: 34, writingDirection: 'rtl', textAlign: 'justify', borderStartWidth: 3, paddingStart: 12 },
  remove: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  removeText: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  empty: { borderRadius: 18, padding: 20, gap: 8, marginTop: 24 },
  emptyTitle: { fontFamily: SCI_FONTS.bodyBold, fontSize: 22, lineHeight: 38 },
})
