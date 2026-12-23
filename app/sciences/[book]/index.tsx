import React, { useMemo } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { allLessons, sciBook, sciEntry, toArabicNum } from '@/sciences'
import type { ReadingPathId } from '@/sciences/types'
import { planDay, useChapterOpen, useSciProgress, useSciences } from '@/store/sciences'
import { CoverScrollPage, GlassNum, GlassRow, GlassLayers, useGlass } from '@/components/CoverPage'
import { EmptyState, ScreenHeader, Screen, SectionHeading, SegmentedControl, Stagger, useFogPalette } from '@/components/ui'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { SCIENCE } from '@/theme/vintage'

/**
 * A book's home: where the reader left off, today's lesson from the
 * thirty-day plan, how far they have come, how deep they read, and the
 * chapters — the first free, the rest behind the book's purchase.
 */
export default function SciBookHome() {
  const router = useRouter()
  const { book: id } = useLocalSearchParams<{ book: string }>()
  const entry = sciEntry(String(id))
  const book = entry ? sciBook(entry.id) : undefined
  const progress = useSciProgress(String(id))
  const setPath = useSciences((s) => s.setPath)
  const isOpen = useChapterOpen(String(id))
  const fog = useFogPalette()
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])

  if (!entry || !book) {
    return (
      <Screen>
        <ScreenHeader title="الكتاب" />
        <EmptyState icon="book" title="تعذّر العثور على هذا الكتاب" />
      </Screen>
    )
  }

  const go = (lessonId: string) => router.push(`/sciences/${entry.id}/${lessonId}` as never)
  const done = new Set(progress.done)

  // Where to pick up: the lesson last opened, else the first not yet read.
  const last = lessons.find((r) => r.lesson.id === progress.last)
  const next = lessons.find((r) => !done.has(r.lesson.id))
  const resume = last && !done.has(last.lesson.id) ? last : next

  const plan = book.plan30 ?? []
  const day = planDay(progress.startedAt, plan.length || 30)
  const today = plan[day - 1]
  const todayLesson = today ? today.lessonIds.find((l) => !done.has(l)) ?? today.lessonIds[0] : undefined

  const paths = book.book.readingPaths
  const path = paths.find((p) => p.id === progress.path) ?? paths[0]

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
            onPress={() => go(resume.lesson.id)}
          />
        ) : null}

        <Thread total={lessons.length} done={lessons.filter((r) => done.has(r.lesson.id)).length} chapters={book.chapters.map((c) => c.lessons.every((l) => done.has(l.id)))} />

        {today && todayLesson ? (
          <>
            <SectionHeading title="درس اليوم" meta={`اليوم ${toArabicNum(day)} من ${toArabicNum(plan.length)}`} />
            <GlassRow
              title={today.title}
              subtitle={today.task}
              subtitleLines={2}
              leading={<GlassNum value={toArabicNum(day)} />}
              onPress={() => go(todayLesson)}
            />
          </>
        ) : null}

        <SectionHeading title="طريقة القراءة" meta={`${toArabicNum(path.minutesPerLesson)} د للدرس`} />
        <SegmentedControl<ReadingPathId>
          segments={paths.map((p) => ({ value: p.id, label: p.title }))}
          selected={path.id}
          onSelect={(p) => setPath(entry.id, p)}
        />
        <Text style={[s.pathNote, { color: fog.ON_FOG.muted }]}>{path.description}</Text>

        <SectionHeading title="الأبواب" meta={`${toArabicNum(book.chapters.length)} بابًا`} />
        {book.chapters.map((c, i) => {
          const open = isOpen(c.order)
          const read = c.lessons.filter((l) => done.has(l.id)).length
          return (
            <Stagger key={c.id} index={i}>
              <GlassRow
                title={`${toArabicNum(c.order)}. ${c.title}`}
                subtitle={c.question}
                subtitleLines={1}
                leading={<Thumb source={entry.images[c.id]} dim={!open} />}
                trailing={
                  open ? (
                    <Text style={[s.count, { color: read === c.lessons.length ? SCIENCE.thread : fog.ON_FOG.muted }]}>
                      {toArabicNum(read)}/{toArabicNum(c.lessons.length)}
                    </Text>
                  ) : (
                    <Icon name="lock" size={16} color={fog.ON_FOG.muted} />
                  )
                }
                onPress={() => go(c.lessons[0].id)}
              />
            </Stagger>
          )
        })}
      </View>
    </CoverScrollPage>
  )
}

/** A chapter's picture, small, at the start of its row. */
function Thumb({ source, dim }: { source: React.ComponentProps<typeof Image>['source'] | undefined; dim: boolean }) {
  if (!source) return null
  return <Image source={source} style={[s.thumb, dim && s.dim]} resizeMode="cover" />
}

/**
 * The gold thread: one knot for each chapter, lit when the chapter is read
 * through, the line between them filling as lessons are read.
 */
function Thread({ total, done, chapters }: { total: number; done: number; chapters: boolean[] }) {
  const { radius } = useTokens()
  const glass = useGlass()
  const fog = useFogPalette()
  const share = total ? done / total : 0
  const complete = total > 0 && done === total
  return (
    <View style={[s.thread, { borderRadius: radius.xl, borderColor: glass.border }]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      <View style={s.threadHead}>
        <Text style={[s.threadTitle, { color: fog.ON_FOG.text }]}>
          {complete ? 'أتممت الكتاب' : 'خيط الكتاب'}
        </Text>
        <Text style={[s.threadMeta, { color: fog.ON_FOG.muted }]}>
          {toArabicNum(done)} من {toArabicNum(total)} درسًا
        </Text>
      </View>
      <View style={s.track} accessibilityLabel={`قرأت ${done} من ${total} درسًا`}>
        <View style={[s.line, { backgroundColor: fog.ON_FOG.muted, opacity: 0.3 }]} />
        <View style={[s.line, { backgroundColor: SCIENCE.thread, width: `${share * 100}%` }]} />
        <View style={s.knots}>
          {chapters.map((lit, i) => (
            <View
              key={i}
              style={[s.knot, { backgroundColor: lit ? SCIENCE.thread : 'transparent', borderColor: lit ? SCIENCE.thread : fog.ON_FOG.muted }]}
            />
          ))}
        </View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  page: { gap: 12 },
  pathNote: { fontSize: 13, textAlign: 'left', marginTop: -2, paddingHorizontal: 4 },
  thumb: { width: 64, height: 36, borderRadius: 8 },
  dim: { opacity: 0.45 },
  count: { fontSize: 13, fontWeight: '700' },
  thread: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12 },
  threadHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  threadTitle: { fontSize: 15, fontWeight: '800' },
  threadMeta: { fontSize: 13, fontWeight: '600' },
  track: { height: 14, justifyContent: 'center' },
  line: { position: 'absolute', start: 0, height: 2, borderRadius: 1, width: '100%' },
  knots: { flexDirection: 'row', justifyContent: 'space-between' },
  knot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
})
