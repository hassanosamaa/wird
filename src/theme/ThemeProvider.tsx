import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useColorScheme } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  type Theme,
  type ThemeMode,
  resolveTheme,
  lightTheme,
} from './tokens'

// ─────────────────────────────────────────────────────────────────────────────

interface ThemeContextValue {
  theme: Theme
  mode: ThemeMode
  resolvedMode: 'light' | 'dark' | 'sepia'
  setMode: (mode: ThemeMode) => void
  toggleDark: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: lightTheme,
  mode: 'light',
  resolvedMode: 'light',
  setMode: () => {},
  toggleDark: () => {},
})

function resolveMode(mode: ThemeMode, systemIsDark: boolean): 'light' | 'dark' | 'sepia' {
  if (mode === 'sepia') return 'sepia'
  if (mode === 'dark') return 'dark'
  if (mode === 'light') return 'light'
  return systemIsDark ? 'dark' : 'light'
}

// ─────────────────────────────────────────────────────────────────────────────

const MODE_KEY = 'islamic-theme-mode'
const MODES: ThemeMode[] = ['light', 'dark', 'system', 'sepia']

/**
 * The page's own ground: dark, always.
 *
 * The theme is not a setting any more — the app is dark by its own design,
 * one screen reads from a lit mushaf and so is light instead — so nothing
 * reads or writes a stored preference. `ThemeScope` is how a screen that
 * differs says so; see the Quran reader for the one that does.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>('dark')

  // The chosen look survives a restart: read once, written on every change.
  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY)
      .then((saved) => { if (saved && MODES.includes(saved as ThemeMode)) setModeState(saved as ThemeMode) })
      .catch(() => {})
  }, [])
  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode)
    AsyncStorage.setItem(MODE_KEY, newMode).catch(() => {})
  }, [])
  const toggleDark = useCallback(() => {
    setModeState((m) => {
      const next = m === 'dark' ? 'light' : 'dark'
      AsyncStorage.setItem(MODE_KEY, next).catch(() => {})
      return next
    })
  }, [])

  const systemIsDark = systemColorScheme === 'dark'

  const theme = useMemo(
    () => resolveTheme(mode, systemIsDark),
    [mode, systemIsDark],
  )
  const resolvedMode = useMemo(
    () => resolveMode(mode, systemIsDark),
    [mode, systemIsDark],
  )

  const value = useMemo(
    () => ({ theme, mode, resolvedMode, setMode, toggleDark }),
    [theme, mode, resolvedMode, setMode, toggleDark],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/**
 * A subtree that stands in a theme of its own.
 *
 * Used by the home screen, which is dark while the rest of the app is light.
 * Everything under it — the page shell, the cards, the text — reads the
 * overridden tokens; nothing outside it is touched.
 */
export function ThemeScope({
  mode,
  children,
}: {
  mode: ThemeMode
  children: React.ReactNode
}) {
  const parent = useTheme()
  const systemIsDark = useColorScheme() === 'dark'

  const theme = useMemo(
    () => resolveTheme(mode, systemIsDark),
    [mode, systemIsDark],
  )
  const resolvedMode = useMemo(
    () => resolveMode(mode, systemIsDark),
    [mode, systemIsDark],
  )

  const value = useMemo(
    () => ({ ...parent, theme, mode, resolvedMode }),
    [parent, theme, mode, resolvedMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// ─────────────────────────────────────────────────────────────────────────────

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}

// Convenience — just the token object
export function useTokens(): Theme {
  return useTheme().theme
}
