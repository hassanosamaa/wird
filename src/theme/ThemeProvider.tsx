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

const STORAGE_KEY = '@islamic_app/theme_mode'

interface ThemeContextValue {
  theme: Theme
  mode: ThemeMode
  resolvedMode: 'light' | 'dark' | 'sepia'
  setMode: (mode: ThemeMode) => void
  toggleDark: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: lightTheme,
  mode: 'system',
  resolvedMode: 'light',
  setMode: () => {},
  toggleDark: () => {},
})

// ─────────────────────────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>('system')
  const [hydrated, setHydrated] = useState(false)

  // Load persisted preference
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark' || stored === 'system' || stored === 'sepia') {
          setModeState(stored)
        }
      })
      .finally(() => setHydrated(true))
  }, [])

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode)
    AsyncStorage.setItem(STORAGE_KEY, newMode).catch(() => {})
  }, [])

  const toggleDark = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark')
  }, [mode, setMode])

  const systemIsDark = systemColorScheme === 'dark'

  const theme = useMemo(
    () => resolveTheme(mode, systemIsDark),
    [mode, systemIsDark],
  )

  const resolvedMode = useMemo((): 'light' | 'dark' | 'sepia' => {
    if (mode === 'sepia') return 'sepia'
    if (mode === 'dark') return 'dark'
    if (mode === 'light') return 'light'
    return systemIsDark ? 'dark' : 'light'
  }, [mode, systemIsDark])

  const value = useMemo(
    () => ({ theme, mode, resolvedMode, setMode, toggleDark }),
    [theme, mode, resolvedMode, setMode, toggleDark],
  )

  // Avoid flash of wrong theme before AsyncStorage resolves
  if (!hydrated) return null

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
