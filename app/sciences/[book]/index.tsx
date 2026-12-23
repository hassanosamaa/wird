import React, { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { allLessons, hasWholeBook, sciEntry, toArabicNum, type Chapter } from '@/sciences'
import { useBookDownload, useSciBook } from '@/sciences/useBook'
import { planDay, useChapterOpen, useSciProgress, useSciences } from '@/store/sciences'
import { CoverScrollPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { EmptyState, ScreenHeader, Screen, SectionHeading, Stagger, useFogPalette } from '@/components/ui'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { Icon } from '@/components/Icons'

/**
 * A book's home: where the reader left off, today's lesson from the
 * thirty-day plan, then the chapters one after another — the first open,
 * the rest locked until the book is bought. A locked chapter never opens:
 * a tap on it asks for the purchase instead.
 */
export default function SciBookHome() {
  const router = useRouter()
  const { book: id } = useLocalSearchParams<{ book: string }>()
  const entry = sciEntry(String(id))
  const book = useSciBook(String(id))
  const progress = useSciProgress(String(id))
  const isOpen = useChapterOpen(String(id))
  const owned = useSciences((s) => s.owned.includes(String(id)))
  const download = useBookDownload(String(id))
  const whole = !book || hasWholeBook(book)
  const fog = useFogPalette()
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const [locked, setLocked] = useState<string | null>(null)

  // Bought but not on the phone yet: fetch the rest once, quietly.
  useEffect(() => {
    if (owned && !whole) download.start()
  }, [owned, whole])

  if (!entry || !book) {
    return (
      <Screen>
        <ScreenHeader title="الكتاب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الكتاب" />
      </Screen>
    )
  }

  /** Opens a lesson — or, in a locked chapter, says the book must be bought. */
  const go = (chapter: Chapter, lessonId: string) => {
    if (!isOpen(chapter.order)) setLocked(chapter.title)
    else router.push(`/sciences/${entry.id}/${lessonId}` as never)
  }
  const chapterOf = (lessonId: string) => lessons.find((r) => r.lesson.id === lessonId)?.chapter
  const done = new Set(progress.done)

  // Where to pick up: the lesson last opened, else the first not yet read.
  const last = lessons.find((r) => r.lesson.id === progress.last)
  const next = lessons.find((r) => !done.has(r.lesson.id))
  const resume = last && !done.has(last.lesson.id) ? last : next

  const plan = book.plan30 ?? []
  const day = planDay(progress.startedAt, plan.length || 30)
  const today = plan[day - 1]
  const todayLesson = today ? today.lessonIds.find((l) => !done.has(l)) ?? today.lessonIds[0] : undefined
  const todayChapter = todayLesson ? chapterOf(todayLesson) : undefined

  return (
    <CoverScrollPage
      cover={entry.cover}
      title={book.book.title}
      meta={`${book.book.subtitle ?? ''} · ${toArabicNum(book.chapters.length)} بابًا · ${toArabicNum(lessons.length)} درسًا`}
    >
      <View style={s.page}>
        {resume ? (
          <GlassRow
            active
            title={resume.lesson.title}
            subtitle={`${progress.last ? 'تابع القراءة' : 'ابدأ من هنا'} · ${resume.chapter.title}`}
            leading={<GlassNum value={toArabicNum(resume.chapter.order)} today />}
            trailing={<Icon name="arrowLeft" size={18} color={fog.ON_FOG.muted} />}
            onPress={() => go(resume.chapter, resume.lesson.id)}
          />
        ) : null}

        {owned && !whole ? (
          <GlassRow
            title={download.busy ? 'بيتحمّل باقي الكتاب…' : 'حمّل باقي الكتاب'}
            subtitle={download.error ?? 'مرة واحدة بالنت، وبعدها تقراه من غير نت'}
            subtitleLines={2}
            leading={<GlassNum value="↓" />}
            onPress={download.busy ? undefined : download.start}
          />
        ) : null}

        {today && todayLesson && todayChapter ? (
          <>
            <SectionHeading title="درس اليوم" meta={`اليوم ${toArabicNum(day)} من ${toArabicNum(plan.length)}`} />
            <GlassRow
              title={today.title}
              subtitle={today.task}
              subtitleLines={2}
              leading={<GlassNum value={toArabicNum(day)} />}
              onPress={() => go(todayChapter, todayLesson)}
            />
          </>
        ) : null}

        <SectionHeading title="الأبواب" meta={`${toArabicNum(book.chapters.length)} بابًا`} />
        {book.chapters.map((c, i) => {
          const open = isOpen(c.order)
          const read = c.lessons.filter((l) => done.has(l.id)).length
          return (
            <Stagger key={c.id} index={i}>
              <GlassRow
                title={c.title}
                subtitle={c.question}
                subtitleLines={1}
                leading={<GlassNum value={toArabicNum(c.order)} locked={!open} />}
                trailing={
                  open ? (
                    <Text style={[s.count, { color: fog.ON_FOG.muted }]}>
                      {toArabicNum(read)}/{toArabicNum(c.lessons.length)}
                    </Text>
                  ) : null
                }
                onPress={() => go(c, c.lessons[0].id)}
              />
            </Stagger>
          )
        })}
      </View>

      <BuyBookSheet entry={entry} chapter={locked} onClose={() => setLocked(null)} />
    </CoverScrollPage>
  )
}

const s = StyleSheet.create({
  page: { gap: 12 },
  count: { fontSize: 13, fontWeight: '700' },
})
