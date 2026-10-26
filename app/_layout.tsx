import React, { useEffect } from 'react'
import { I18nManager, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { GestureWrapper } from '@/components/GestureWrapper'
import { PlayerProvider } from '@/contexts/PlayerContext'
import { GlobalPlayer } from '@/components/GlobalPlayer'
import { DownloadToast } from '@/components/DownloadToast'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'

SplashScreen.preventAutoHideAsync()

// Force RTL layout for the entire app
I18nManager.forceRTL(true)

function ThemedStack() {
  const { theme, resolvedMode } = useTheme()
  const { colors } = theme

  useEffect(() => {
    SplashScreen.hideAsync()
  }, [])

  return (
    <>
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgFrom },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="reciters/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="azkar/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="audio/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="downloads" options={{ headerShown: false }} />
        <Stack.Screen name="watch" options={{ headerShown: false }} />
        <Stack.Screen name="surahs/[id]" options={{ title: 'قراء السورة', headerShown: false }} />
        <Stack.Screen name="favorites/index" options={{ title: 'المفضلة', headerShown: false }} />
        <Stack.Screen name="settings/index" options={{ title: 'الإعدادات', headerShown: false }} />
        <Stack.Screen name="tv/index" options={{ title: 'البث المباشر', headerShown: false }} />
        <Stack.Screen name="videos/index" options={{ title: 'الفيديوهات', headerShown: false }} />
        <Stack.Screen name="tafasir/index" options={{ title: 'التفاسير', headerShown: false }} />
        <Stack.Screen name="quran/[surahId]" options={{ headerShown: false }} />
        <Stack.Screen name="quran/search" options={{ headerShown: false }} />
        <Stack.Screen name="quran/bookmarks" options={{ headerShown: false }} />
      </Stack>
      <GlobalPlayer />
      <DownloadToast />
    </>
  )
}

export default function RootLayout() {
  return (
    <GestureWrapper style={s.root}>
      <ThemeProvider>
        <PlayerProvider>
          <View style={s.root}>
            <ThemedStack />
          </View>
        </PlayerProvider>
      </ThemeProvider>
    </GestureWrapper>
  )
}

const s = StyleSheet.create({
  root: { flex: 1 },
})
