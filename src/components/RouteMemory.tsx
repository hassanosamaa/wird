import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useGlobalSearchParams, usePathname, useRootNavigationState, useRouter } from 'expo-router'
import { useQuranStore } from '@/store/quran'
import { seerahRouteFromOld } from '@/seerah'

const KEY = 'islamic-last-route'
/** Coming back after longer than this opens on the home page, as a new day. */
const KEEP_MS = 12 * 60 * 60 * 1000

/** Pages not worth reopening on their own: the home tabs and passing screens. */
function worthKeeping(path: string): boolean {
  if (path === '/' || path === '') return false
  if (/^\/(surahs|reciters|library|downloads)$/.test(path)) return false // tabs
  if (path.startsWith('/quran/memorize-setup')) return false
  if (path === '/reels') return false // it would start playing out loud
  // Private pages: never what the app opens on in front of someone else.
  if (/^\/journey\/(quit|secret|mirror|letter)/.test(path)) return false
  return true
}

interface Saved {
  path: string
  params: Record<string, string>
  at: number
  /** 2 once written for the seerah's 36 chapters; a page saved before then
   *  names a chapter by its old number. */
  v?: number
}

/**
 * Brings the reader back to where they were.
 *
 * Android ends an app left in the background for a while to free memory, and
 * the next open is a fresh start — on the home page, wherever the reader had
 * been. So the page in view is written down as it changes, and a fresh start
 * opens it again (on top of the home page, so back still leads home). In the
 * mushaf the place is the last ayah read, not the one the page was opened on.
 */
export function RouteMemory() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useGlobalSearchParams()
  const navReady = !!useRootNavigationState()?.key
  const restored = useRef(false)
  /** Set once the reopening is done (or skipped): only then are pages written down. */
  const ready = useRef(false)
  const lastWritten = useRef('')

  // Once, on a fresh start and once navigation can take a push: reopen the
  // saved page if it is recent.
  useEffect(() => {
    if (restored.current || !navReady) return
    restored.current = true
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY)
        if (!raw) return
        const saved = JSON.parse(raw) as Saved
        if (!saved?.path || Date.now() - saved.at > KEEP_MS) return
        if (!worthKeeping(saved.path)) return
        const p = { ...saved.params }
        if ((saved.v ?? 1) < 2) {
          saved.path = seerahRouteFromOld(saved.path)
          if (/^\/seerah\/(video|quiz)$/.test(saved.path) && p.id) p.id = seerahRouteFromOld(`/seerah/quiz?id=${p.id}`).split('=')[1]
        }
        // The mushaf reopens at the last ayah read in that surah.
        const m = /^\/quran\/(\d+)$/.exec(saved.path)
        if (m) {
          const last = useQuranStore.getState().lastRead
          if (last && String(last.surahId) === m[1]) p.ayah = String(last.ayahNum)
        }
        const query = Object.entries(p)
          .filter(([, v]) => v != null && v !== '')
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&')
        // After the first frame, so the home page is under it for back.
        await new Promise((r) => setTimeout(r, 50))
        router.push((saved.path + (query ? `?${query}` : '')) as never)
      } catch { /* nothing saved, or unreadable: stay home */ } finally {
        ready.current = true
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navReady])

  // Every page change after that is written down.
  useEffect(() => {
    if (!ready.current) return
    const segments = new Set(pathname.split('/').filter(Boolean))
    const clean: Record<string, string> = {}
    for (const [k, v] of Object.entries(params)) {
      // A value already in the path (the surah of /quran/2) is not repeated.
      if (typeof v === 'string' && !segments.has(v)) clean[k] = v
    }
    const where = pathname + JSON.stringify(clean)
    if (where === lastWritten.current) return
    lastWritten.current = where
    const saved: Saved = { path: pathname, params: clean, at: Date.now(), v: 2 }
    AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {})
  }, [pathname, params])

  // Leaving the app is what the 12 hours count from, not opening the page.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'background' || !ready.current) return
      AsyncStorage.getItem(KEY)
        .then((raw) => {
          if (!raw) return
          const saved = JSON.parse(raw) as Saved
          return AsyncStorage.setItem(KEY, JSON.stringify({ ...saved, at: Date.now() }))
        })
        .catch(() => {})
    })
    return () => sub.remove()
  }, [])

  return null
}
