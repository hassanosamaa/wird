import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { HABIB_TITLE, refreshHabib, useHabibEpisodes, useHabibListed } from '@/habibAudio'
import { firstLook, newsOf, type News, type NewsSource, type Seen, type Shelf, type Words } from '@/newsDiff'
import { PROPHET_STORIES, PROPHETS_TITLE } from '@/prophetStories'
import { SCIENCE_BOOKS, SCIENCES_TITLE } from '@/sciences'
import { SEERAH_AUDIO, SEERAH_AUDIO_TITLE } from '@/seerahAudio'
import { refreshSeerahVideos, seerahVideoList, useSeerahVideos } from '@/seerahVideos'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'

/**
 * What is new in the library: an episode, a video, a story, a book.
 *
 * Nothing is written here when something comes out. What each shelf holds is
 * held against what this reader has seen of it, so a line added to a list on
 * the server, or a book that came with an update, is told by itself: a dot on
 * the library's tab until it is opened, and a note on the library's cover
 * until the page the new thing is on is opened, or the note is closed.
 */

/** Out just before the app could tell: told once all the same. */
const ANNOUNCE = ['habib-11']

const EPISODES: Words = ['حلقة جديدة', 'حلقتين جداد', 'حلقات جديدة', 'حلقة جديدة']
const VIDEOS: Words = ['فيديو جديد', 'فيديوهين جداد', 'فيديوهات جديدة', 'فيديو جديد']
const STORIES: Words = ['قصة جديدة', 'قصتين جداد', 'قصص جديدة', 'قصة جديدة']
const BOOKS: Words = ['كتاب جديد', 'كتابين جداد', 'كتب جديدة', 'كتاب جديد']

/** The shelves that change only with the app. */
const BUILT_IN: Shelf[] = [
  {
    source: 'seerah-audio', name: SEERAH_AUDIO_TITLE, words: EPISODES, route: '/seerah/audio', card: 'seerah', ready: true,
    items: SEERAH_AUDIO.map((it) => ({ id: it.slug, title: it.title })),
  },
  {
    source: 'prophets', name: PROPHETS_TITLE, words: STORIES, route: '/prophets', card: 'prophets', ready: true,
    items: PROPHET_STORIES.map((p) => ({ id: p.item.slug, title: p.item.title })),
  },
  {
    source: 'sciences', name: SCIENCES_TITLE, words: BOOKS, route: '/sciences', card: 'sciences', ready: true,
    items: SCIENCE_BOOKS.map((b) => ({ id: b.id, title: b.title })),
  },
  {
    source: 'books', name: 'الكتب', words: BOOKS, route: '/books', card: 'books', ready: true,
    items: TAZKIYAH_BOOKS.map((b) => ({ id: b.id, title: b.titleAr })),
  },
]

interface NewsState {
  seen: Seen
  /** What was new when the library was last opened: the tab's dot is for anything else. */
  tab: string[]
}

const useNews = create<NewsState>()(
  persist(
    (): NewsState => ({ seen: {}, tab: [] }),
    { name: 'wird-library-news', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

const keysOf = (news: News[]) => news.flatMap((n) => n.ids.map((id) => `${n.source}:${id}`))

function see(news: News[]) {
  if (!news.length) return
  useNews.setState(({ seen }) => {
    const next = { ...seen }
    for (const n of news) next[n.source] = [...new Set([...(next[n.source] ?? []), ...n.ids])]
    return { seen: next }
  })
}

/** Everything new is seen: the note's ×. */
export const closeNews = see

function useShelves(): Shelf[] {
  const habib = useHabibEpisodes()
  const habibListed = useHabibListed()
  const listed = useSeerahVideos()
  return useMemo(() => [
    {
      source: 'habib', name: HABIB_TITLE, words: EPISODES, route: '/habib', card: 'seerah', ready: habibListed,
      items: habib.items.map((it) => ({ id: it.slug, title: it.title })),
    },
    {
      source: 'videos', name: 'فيديوهات السيرة', words: VIDEOS, route: '/seerah/videos', card: 'seerah', ready: listed.fetchedAt > 0,
      items: seerahVideoList(listed).map((v) => ({ id: listed.videos[v.key], title: v.title })),
    },
    ...BUILT_IN,
  ], [habib, habibListed, listed])
}

/** What is new, a line for each shelf that has any. */
export function useLibraryNews(): News[] {
  const shelves = useShelves()
  const seen = useNews((s) => s.seen)
  return useMemo(() => newsOf(shelves, seen), [shelves, seen])
}

const refresh = () => {
  void refreshHabib()
  void refreshSeerahVideos()
}

/** Whether the library's tab gets its dot. Mounted with the tab bar, it also keeps the lists read and takes the first look at each. */
export function useTabNews(): boolean {
  const shelves = useShelves()
  const news = useLibraryNews()
  const { seen, tab } = useNews()
  const back = useSyncExternalStore(useNews.persist.onFinishHydration, useNews.persist.hasHydrated)
  useEffect(() => {
    refresh()
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refresh() })
    return () => sub.remove()
  }, [])
  useEffect(() => {
    // Before what was seen is back from the phone, all of it would look unseen.
    if (!back) return
    const next = firstLook(shelves, seen, ANNOUNCE)
    if (next) useNews.setState({ seen: next })
  }, [back, shelves, seen])
  return keysOf(news).some((k) => !tab.includes(k))
}

/** For the library itself: its news, the lists read again, and the tab's dot gone while it is open. */
export function useLibraryOpened(): News[] {
  const news = useLibraryNews()
  useFocusEffect(useCallback(() => refresh(), []))
  useFocusEffect(useCallback(() => {
    if (news.length) useNews.setState({ tab: keysOf(news) })
  }, [news]))
  return news
}

/** For the page a shelf opens on: being there is seeing what is new on it. */
export function useSeesNews(source: NewsSource) {
  const news = useLibraryNews()
  useFocusEffect(useCallback(() => see(news.filter((n) => n.source === source)), [news, source]))
}
