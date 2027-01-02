import React from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Icon, type IconName } from '@/components/Icons'
import { IconBadge } from '@/components/ui'
import { atEnd, placeShare, placeText, useLastPlace, usePlace } from '@/store/readingPlace'
import { useTokens } from '@/theme/ThemeProvider'

/** At the head of a list: what was left midway, how far it got, and the way back into it. */
export function ContinueCard({ icon, kicker, title, line, progress, onPress }: {
  icon: IconName
  /** «كمّل القراءة». */
  kicker: string
  title: string
  line?: string
  progress?: number
  onPress: () => void
}) {
  const { colors } = useTokens()
  return (
    <GlassRow
      title={title}
      subtitle={line ? `${kicker} · ${line}` : kicker}
      progress={progress}
      leading={<IconBadge icon={icon} />}
      trailing={<Icon name="arrow" size={15} color={colors.iconInactive} />}
      onPress={onPress}
    />
  )
}

/** One chapter of a book, as its list knows it. */
export interface BookItem { id: string; title: string; route: string }

/**
 * A reading list's header: the chapter read last and the page it was left at.
 * Read to its last page, the one after it is offered instead.
 */
export function ContinueReading({ book, items }: { book: string; items: BookItem[] }) {
  const router = useRouter()
  const last = useLastPlace(book)
  const index = last ? items.findIndex((x) => x.id === last.item) : -1
  const next = last && index >= 0 && atEnd(last.place) ? items[index + 1] : undefined
  const item = next ?? items[index]
  return (
    <View style={{ paddingTop: 12 }}>
      {last && item ? (
        <ContinueCard
          icon="book"
          kicker={next ? 'خلّصت اللي قبله، كمّل بده' : 'كمّل القراءة'}
          title={item.title}
          line={next ? undefined : placeText(last.place)}
          progress={next ? undefined : placeShare(last.place)}
          onPress={() => router.push(item.route as never)}
        />
      ) : null}
    </View>
  )
}

/** What a chapter's row says of its place: nothing where it was never read past its first page. */
export function useRowPlace(book: string, item: string, subtitle?: string) {
  const place = usePlace(book, item)
  if (!place || place.page < 2) return { subtitle, progress: undefined }
  const line = atEnd(place) ? placeText(place) : `وقفت عند ${placeText(place)}`
  return { subtitle: subtitle ? `${subtitle} · ${line}` : line, progress: placeShare(place) }
}

/** A chapter's row in a reading list, with the page it was left at. */
export function ReadRow({ book, item, subtitle, ...row }: React.ComponentProps<typeof GlassRow> & { book: string; item: string }) {
  return <GlassRow {...row} {...useRowPlace(book, item, subtitle)} />
}
