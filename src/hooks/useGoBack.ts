import { useCallback } from 'react'
import { useRouter } from 'expo-router'

/**
 * Going back, with somewhere to go when there is no back.
 *
 * `router.back()` on its own warns "the action GO_BACK was not handled by any
 * navigator" and leaves the reader stuck on the screen. That happens whenever
 * the screen is the first one of the session rather than one pushed onto it —
 * opening a link straight into a surah, a notification taken from the lock
 * screen, or a reload while the screen is open, which is why it shows up
 * constantly in development.
 *
 * So the history is asked first, and the given screen stands in for the step
 * that is not there.
 *
 * @param fallback where to go when nothing was pushed before this screen
 */
export function useGoBack(fallback = '/') {
  const router = useRouter()

  return useCallback(() => {
    if (router.canGoBack()) {
      router.back()
      return
    }
    // replace, not push: the screen being left should not become the thing the
    // next back press returns to.
    router.replace(fallback as never)
  }, [router, fallback])
}
