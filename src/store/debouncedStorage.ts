import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import type { StateStorage } from 'zustand/middleware'

/**
 * AsyncStorage-backed zustand storage that coalesces writes: each key is
 * written once the caller has been quiet for `delayMs`, instead of on every
 * state change (e.g. every tasbih bead). Pending writes are flushed when the
 * app leaves the foreground so nothing is lost if the OS kills it.
 */
export function debouncedStorage(delayMs = 600): StateStorage {
  const pending = new Map<string, string>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  const write = (key: string) => {
    const t = timers.get(key)
    if (t) clearTimeout(t)
    timers.delete(key)
    const value = pending.get(key)
    if (value === undefined) return Promise.resolve()
    pending.delete(key)
    return AsyncStorage.setItem(key, value).catch(() => {})
  }

  const flushAll = () => Promise.all([...pending.keys()].map(write))

  AppState.addEventListener('change', (state) => {
    if (state !== 'active') flushAll()
  })

  return {
    getItem: (key) => (pending.has(key) ? pending.get(key)! : AsyncStorage.getItem(key)),
    setItem: (key, value) => {
      pending.set(key, value)
      const t = timers.get(key)
      if (t) clearTimeout(t)
      timers.set(key, setTimeout(() => write(key), delayMs))
    },
    removeItem: async (key) => {
      const t = timers.get(key)
      if (t) clearTimeout(t)
      timers.delete(key)
      pending.delete(key)
      await AsyncStorage.removeItem(key)
    },
  }
}
