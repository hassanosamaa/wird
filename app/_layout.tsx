import React, { useEffect, useMemo, useState } from 'react'
import { startTasbihBubble } from '@/tasbihBubble'
import { initPurchases } from '@/sciences/purchase'
import { AppState, I18nManager, StyleSheet, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { loadAsync as loadFontAsync, useFonts } from 'expo-font'
import { GestureWrapper } from '@/components/GestureWrapper'
import { PlayerProvider } from '@/contexts/PlayerContext'
import { GlobalPlayer } from '@/components/GlobalPlayer'
import { SettingsDrawer } from '@/components/SettingsDrawer'
import { RouteMemory } from '@/components/RouteMemory'
import { WidgetSync } from '@/widget/syncWidget'
import { StartScreen } from '@/components/StartScreen'
import { DownloadToast } from '@/components/DownloadToast'
import { AppAlertHost } from '@/components/AppAlert'
import { SaveSheetHost } from '@/components/SaveSheet'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'
import { applyUIFont } from '@/theme/applyUIFont'
import { syncReminders } from '@/reminders'
import { sameTune } from '@/prayerTune'
import { usePrayerSettings } from '@/store/prayer'
import { startPointsSync } from '@/store/points'
import { startCelebrations } from '@/wallet/celebrate'
import { startUpdatePrompt } from '@/appUpdate'
import { bookSunnahEves } from '@/sunnahRemind'
import { clearPastTimed, listenForTaps, useTimed } from '@/timed'

SplashScreen.preventAutoHideAsync()

// Must run before the first render so no text paints in the system face.
// It reports whether it took, but a false here is cosmetic, never fatal.
applyUIFont()

/**
 * Registers the icon face before anything renders.
 *
 * Every icon from `@expo/vector-icons` reads `Font.isLoaded` in its
 * constructor and, finding the face missing, waits on it from
 * `componentDidMount` before drawing anything. On the web that wait gives up
 * after twelve seconds, and when it does the icon is left holding an empty
 * `<Text/>` for good — the state that would let it draw is set on the line
 * after the one that threw. So a slow first paint does not make the icons
 * late; it makes them never arrive.
 *
 * Registering the face here heads that off. The web loader writes its
 * `@font-face` rule synchronously, so by the time React builds the first icon
 * `isLoaded` already answers yes, and no icon ever waits on anything. The
 * browser then paints the glyphs as soon as it has fetched the file, which is
 * what a `@font-face` rule is for.
 *
 * `useFonts` would be the obvious home for this and is the wrong one: it
 * loads from an effect, and React runs a child's effects before its parent's,
 * so every icon on the first screen has already given up by then.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
loadFontAsync({ ionicons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf') })
  // The face is registered either way; a rejection here only means the bytes
  // were slow, and left unhandled it would surface as a crash in development.
  .catch(() => {})

// Force RTL layout for the entire app
I18nManager.forceRTL(true)

function ThemedStack({ ready }: { ready: boolean }) {
  const { theme, resolvedMode } = useTheme()
  const { colors } = theme

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {})
  }, [ready])

  /**
   * Re-books the reminders on every start.
   *
   * Prayer times shift a few minutes from one day to the next, and a
   * schedule booked a week ago is drifting against them. Booking them again
   * from the day the app is opened on keeps the adhan honest, and costs
   * nothing when no reminder is switched on.
   */
  useEffect(() => { void syncReminders() }, [])
  // The day before Arafah and Ashura, a word about tomorrow's fast.
  useEffect(() => { void bookSunnahEves() }, [])

  // Google Play, through RevenueCat: which books of «علوم شرعية» are bought.
  useEffect(() => { initPurchases() }, [])

  // The points ledger: written as the reader reads, beads, memorizes and plays.
  useEffect(() => startPointsSync(), [])
  // A reward new in the wallet is told once, as it comes.
  useEffect(() => startCelebrations(), [])
  // A new version of the app is offered as it opens.
  useEffect(() => startUpdatePrompt(), [])

  // «أوقات الذكر»: booked again when one is turned on or off or moved, a tap
  // on one opens its place, and the ones whose time is over are taken down.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = useTimed.subscribe(() => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => void syncReminders(), 800)
    })
    // A beat first: opened from a notification, the navigator is not up yet.
    const taps = listenForTaps((route) => setTimeout(() => router.push(route as never), 600))
    void clearPastTimed()
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') void clearPastTimed() })
    const beads = startTasbihBubble()
    return () => { off(); taps(); app.remove(); beads(); if (timer) clearTimeout(timer) }
  }, [])

  // A new city or a new way of reckoning moves every time: the adhan and the
  // next-prayer card in the shade are booked again from it.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = usePrayerSettings.subscribe((now, was) => {
      if (now.city !== was.city || now.country !== was.country || now.method !== was.method) {
        void syncReminders()
      } else if (!sameTune(now.tune, was.tune)) {
        // Moved a minute a press: booked once the pressing stops.
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => void syncReminders(), 800)
      }
    })
    return () => { off(); if (timer) clearTimeout(timer) }
  }, [])

  /*
   * The navigator's own ground, in the app's colours.
   *
   * Left to its defaults it is React Navigation's light grey, and that is
   * what flashed white between pages: it shows through for the moment a
   * screen slides in before it has drawn, and under every transparent scene.
   */
  const navTheme = useMemo(() => {
    const base = resolvedMode === 'dark' ? DarkTheme : DefaultTheme
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.bgFrom,
        card: colors.bgFrom,
        border: 'transparent',
        primary: colors.primary,
        text: colors.textPrimary,
      },
    }
  }, [resolvedMode, colors.bgFrom, colors.primary, colors.textPrimary])

  return (
    <NavThemeProvider value={navTheme}>
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bgFrom }]} pointerEvents="none" />
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgFrom },
          /*
           * A short cross-fade rather than a slide. A slide pushes the old page
           * away before the new one has drawn, and the gap between them showed
           * as a flash of bare ground — white, then black. Fading, the old page
           * stays under the new one until it has fully appeared.
           */
          animation: 'fade',
          animationDuration: 220,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="reciters/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="azkar/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="tasbih/index" options={{ headerShown: false }} />
        <Stack.Screen name="reflect/index" options={{ headerShown: false }} />
        <Stack.Screen name="audio/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="more" options={{ headerShown: false }} />
        <Stack.Screen name="watch" options={{ headerShown: false }} />
        <Stack.Screen name="surahs/[id]" options={{ title: 'قراء السورة', headerShown: false }} />
        <Stack.Screen name="favorites/index" options={{ title: 'المفضلة', headerShown: false }} />
        <Stack.Screen name="feed/index" options={{ title: 'النهارده', headerShown: false }} />
        <Stack.Screen name="settings/index" options={{ title: 'الإعدادات', headerShown: false }} />
        <Stack.Screen name="tv/index" options={{ title: 'البث المباشر', headerShown: false }} />
        <Stack.Screen name="videos/index" options={{ title: 'الفيديوهات', headerShown: false }} />
        <Stack.Screen name="tafasir/index" options={{ title: 'التفاسير', headerShown: false }} />
        <Stack.Screen name="quran/[surahId]" options={{ headerShown: false }} />
        <Stack.Screen name="quran/search" options={{ headerShown: false }} />
        <Stack.Screen name="quran/bookmarks" options={{ headerShown: false }} />
        <Stack.Screen name="quran/khatmah" options={{ headerShown: false }} />
        <Stack.Screen name="tajweed/index" options={{ headerShown: false }} />
        <Stack.Screen name="tajweed/[id]" options={{ headerShown: false }} />
      </Stack>
      <GlobalPlayer />
      {/* Reopens the page the reader was on after Android ends the app. */}
      <RouteMemory />
      <WidgetSync />
      <DownloadToast />
      <SaveSheetHost />
      <AppAlertHost />
      {/* Last, so it draws over the player and anything else on screen. */}
      <SettingsDrawer />
    </NavThemeProvider>
  )
}

export default function RootLayout() {
  /** The mushaf page is typeset in KFGQPC Uthmanic Hafs, so the splash stays up until
   *  the face is registered — otherwise the first paint uses the system font
   *  and visibly reflows once the real one swaps in. */
  const [fontsLoaded, fontError] = useFonts({
    UthmanicHafs: require('../assets/fonts/UthmanicHafs.ttf'),
    'IBMPlexSansArabic-Regular': require('../assets/fonts/IBMPlexSansArabic-Regular.ttf'),
    'IBMPlexSansArabic-SemiBold': require('../assets/fonts/IBMPlexSansArabic-SemiBold.ttf'),
    // The book face: Naskh as religious books are printed in (OFL, aliftype/amiri).
    'Amiri-Regular': require('../assets/fonts/Amiri-Regular.ttf'),
    'Amiri-Bold': require('../assets/fonts/Amiri-Bold.ttf'),
    // The titles of the framed book pages.
    'PlaypenSansArabic-SemiBold': require('../assets/fonts/PlaypenSansArabic-SemiBold.ttf'),
    // Ayat quoted in «علوم شرعية», with their full vocalization.
    'AmiriQuran-Regular': require('../assets/fonts/AmiriQuran-Regular.ttf'),
    // The reading pages' controls.
    'Cairo-Regular': require('@expo-google-fonts/cairo/400Regular/Cairo_400Regular.ttf'),
    'Cairo-Medium': require('@expo-google-fonts/cairo/500Medium/Cairo_500Medium.ttf'),
    'Cairo-Bold': require('@expo-google-fonts/cairo/700Bold/Cairo_700Bold.ttf'),
  })

  /**
   * A font that neither resolves nor errors would otherwise hold the splash
   * screen forever, which reads as a hang. Showing the app in the system face
   * is far better than never showing it.
   */
  const [waitedLongEnough, setWaitedLongEnough] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setWaitedLongEnough(true), 3000)
    return () => clearTimeout(id)
  }, [])

  const ready = fontsLoaded || fontError != null || waitedLongEnough

  return (
    <GestureWrapper style={s.root}>
      <ThemeProvider>
        <PlayerProvider>
          <View style={s.root}>
            <ThemedStack ready={ready} />
            {/* The opening picture, over everything until it fades. */}
            <StartScreen ready={ready} />
          </View>
        </PlayerProvider>
      </ThemeProvider>
    </GestureWrapper>
  )
}

const s = StyleSheet.create({
  root: { flex: 1 },
})
