import React, { useEffect, useMemo } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { SAHABA, SAHABA_KEY, SAHABA_SOURCE, SAHABA_TITLE } from '@/sahaba'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { actionsHeight, BookActions, BookScreen, pageOf } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { textBlocks } from '@/reading/pages'

/** One Companion's story, a book like the others. */
export default function SahabiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const sahabi = SAHABA[index]
  const item = index + 1
  const router = useRouter()

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marked = useItemMarked(SAHABA_KEY, item, SAHABA.length)

  useEffect(() => { ensureStarted(SAHABA_KEY) }, [ensureStarted])
  useNoteReading(SAHABA_TITLE, sahabi?.name, `/sahaba/${id}`)

  const text = useMemo(
    () =>
      sahabi
        ? sahabi.sections.flatMap((section, i) =>
            textBlocks(section.paragraphs.join('\n'), {
              title: i === 0 ? `${sahabi.name} رضي الله ${sahabi.female ? 'عنها' : 'عنه'}` : undefined,
              heading: section.title ?? undefined,
            }))
        : [],
    [sahabi],
  )

  if (!sahabi) {
    return (
      <BookScreen>
        <ScreenHeader title={SAHABA_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذه القصة" />
      </BookScreen>
    )
  }

  const meta = `القصة ${pageOf(item, SAHABA.length)} · ${SAHABA_SOURCE}`
  const end = {
    height: actionsHeight(meta),
    node: (
      <BookActions
        meta={meta}
        actions={[
          {
            icon: 'check',
            solid: true,
            done: marked,
            caption: 'قريتها',
            label: marked ? 'قريتها — اضغط لو عايز تشيل العلامة' : 'قريتها — علّم عليها',
            onPress: () => toggleItem(SAHABA_KEY, SAHABA_KEY, item, SAHABA.length),
          },
          {
            icon: 'link',
            caption: sahabi.female ? 'علاقاتها' : 'علاقاته',
            label: `علاقات${sahabi.female ? 'ها' : 'ه'} بالصحابة — على الخريطة`,
            onPress: () => router.push({ pathname: '/sahaba/map', params: { id: sahabi.id } } as never),
          },
        ]}
      />
    ),
  }

  return <BookReader key={id} book={SAHABA_TITLE} mark={{ book: SAHABA_KEY, item: String(id) }} blocks={[...text, end]} />
}
