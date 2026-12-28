import React, { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { allLessons, hasWholeBook, sciEntry, toArabicNum, type Chapter } from '@/sciences'
import { useBookDownload, useSciBook } from '@/sciences/useBook'
import { useChapterOpen, useSciProgress, useSciences } from '@/store/sciences'
import { CoverScrollPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { EmptyState, IconBadge, ScreenHeader, Screen, SectionHeading, Stagger, useFogPalette } from '@/components/ui'
import { BuyBookSheet } from '@/components/BuyBookSheet'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

/**
 * A book's home: its chapters one after another — the first open, the rest
 * locked until the book is bought, each ticked once read through. A locked
 * chapter never opens: a tap on it asks for the purchase instead.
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
  const { colors } = useTokens()
  const lessons = useMemo(() => (book ? allLessons(book) : []), [book])
  const [locked, setLocked] = useState<string | null>(null)

  // Bought but not on the phone yet: offer to fetch the rest, once a visit.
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

  const done = new Set(progress.done)
  const notes =
    Object.values(progress.reflections).filter((t) => t.trim()).length +
    progress.tasks.length + (progress.practice?.length ?? 0) + (progress.quotes?.length ?? 0)
  /**
   * Opens a chapter — its opening, then its lessons, on one page that
   * remembers where it was left — or, if locked, says the book must be bought.
   */
  const go = (chapter: Chapter) => {
    if (!isOpen(chapter.order)) return setLocked(chapter.title)
    router.push(`/sciences/${entry.id}/${chapter.lessons[0].id}` as never)
  }

  return (
    <CoverScrollPage
      cover={entry.cover}
      gilt="full"
      title={book.book.title}
      meta={`${book.book.subtitle ?? ''} · ${toArabicNum(book.chapters.length)} بابًا · ${toArabicNum(lessons.length)} درسًا`}
    >
      <View style={s.page}>
        {owned && !whole ? (
          <GlassRow
            title={download.busy ? 'بيتحمّل باقي الكتاب…' : 'حمّل باقي الكتاب'}
            subtitle={download.error ?? 'مرة واحدة بالنت، وبعدها تقراه من غير نت'}
            subtitleLines={2}
            leading={<GlassNum value="↓" />}
            onPress={download.busy ? undefined : download.start}
          />
        ) : null}

        <GlassRow
          title="دفتري"
          subtitle={notes ? `${toArabicNum(notes)} من تأملاتك ومهامك وجملك` : 'تأملاتك ومهامك والجمل التي حفظتها، في مكان واحد'}
          leading={<IconBadge icon="edit" size={40} round />}
          onPress={() => router.push(`/sciences/${entry.id}/notebook` as never)}
        />

        <SectionHeading title="الأبواب" meta={`${toArabicNum(book.chapters.length)} بابًا`} />
        {book.chapters.map((c, i) => {
          const open = isOpen(c.order)
          const read = c.lessons.filter((l) => done.has(l.id)).length
          const finished = read === c.lessons.length
          return (
            <Stagger key={c.id} index={i}>
              <GlassRow
                title={c.title}
                subtitle={c.question}
                subtitleLines={1}
                leading={<GlassNum value={toArabicNum(c.order)} locked={!open} />}
                trailing={
                  finished ? (
                    // Read through: marked, as a page is ticked off.
                    <View style={[s.tick, { backgroundColor: colors.primary }]} accessibilityLabel="اتقرا">
                      <Icon name="check" size={15} color={colors.textOnPrimary} />
                    </View>
                  ) : open && read > 0 ? (
                    <Text style={[s.count, { color: fog.ON_FOG.muted }]}>
                      {toArabicNum(read)}/{toArabicNum(c.lessons.length)}
                    </Text>
                  ) : null
                }
                onPress={() => go(c)}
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
  tick: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 13, fontWeight: '700' },
})
