import { useCallback, useEffect, useRef } from 'react'
import type { FlatList } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Opens a list on the row it was left at (`at`), once the rows are there.
 *
 * The rows are of every height, so the list may not know where row twenty
 * is yet: when it says so, it is moved near by the average height and
 * asked again.
 */
export function useResumeAt<T>(at: number | null, ready: boolean) {
  const listRef = useRef<FlatList<T>>(null)
  const insets = useSafeAreaInsets()
  const done = useRef(false)
  // Clear of the cover that stays pinned at the top, and the back button on it.
  const viewOffset = insets.top + 150

  useEffect(() => {
    if (done.current || !ready || at == null || at <= 0) return
    done.current = true
    const t = setTimeout(() => {
      try {
        listRef.current?.scrollToIndex({ index: at, animated: true, viewOffset })
      } catch { /* handled below */ }
    }, 450)
    return () => clearTimeout(t)
  }, [ready, at, viewOffset])

  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false })
      setTimeout(() => {
        try {
          listRef.current?.scrollToIndex({ index: info.index, animated: true, viewOffset })
        } catch { /* left near enough */ }
      }, 250)
    },
    [viewOffset],
  )

  return { listRef, onScrollToIndexFailed }
}
