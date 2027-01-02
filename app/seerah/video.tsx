import React, { useEffect, useMemo } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useVideoPlayer, VideoView } from 'expo-video'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { useVideoPlace } from '@/hooks/useVideoPlace'
import { usePlayer } from '@/contexts/PlayerContext'
import { useSeerahVideo } from '@/seerahVideos'
import { localVideo } from '@/services/seerahVideoFiles'
import { useLandscape } from '@/services/landscape'
import { useSeerahDone } from '@/store/seerahDone'
import { DESERT } from '@/theme/vintage'

const LOGO = require('../../assets/logo-mark.png')

/**
 * One of the seerah's videos on the whole screen, played from start to end with the
 * player's own controls. Only to watch: no scenes and no questions. Watched to
 * its end, it is marked done in the list.
 */
export default function SeerahVideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const video = useSeerahVideo(index)
  const audio = usePlayer()
  // Sideways, edge to edge, while the video is open.
  useLandscape(!!video)

  // The copy on the phone when there is one. Chosen as the screen opens, so a
  // download that finishes midway does not restart the video.
  const source = useMemo(() => {
    if (!video) return null
    return { uri: localVideo(video) ?? video }
  }, [video])
  const player = useVideoPlayer(source, (p) => {
    p.loop = false
    p.play()
  })
  const net = useNoNet(player, source)
  useVideoPlace(player, video)

  useEffect(() => {
    if (!video) return
    const sub = player.addListener('playToEnd', () => useSeerahDone.getState().mark(video))
    return () => sub.remove()
  }, [player, video])

  useEffect(() => {
    // The recitation never sounds over the video.
    if (audio.playing) audio.toggle()
    return () => { try { player.pause() } catch { /* already released */ } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#000000' } }} />
      <StatusBar hidden style="light" />
      {video ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: false }}
          buttonOptions={{ showSettings: false, showSubtitles: false, showNext: false, showPrevious: false }}
        />
      ) : (
        <Text style={s.empty}>الفيديو ده مش موجود دلوقتي</Text>
      )}
      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}
      <View style={[s.top, { top: insets.top + 10 }]} pointerEvents="box-none">
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="خروج">
          <View style={s.close}>
            <Icon name="x" size={18} color={DESERT.onGold} />
          </View>
        </PressableScale>
        {/* The app's mark, across from the way out: sideways, both sit beside the picture, clear of the maker's own mark on it. */}
        <Image source={LOGO} fadeDuration={0} style={s.logo} accessible={false} />
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  empty: { color: '#FFFFFF', fontSize: 16, textAlign: 'center' },
  top: { position: 'absolute', start: 14, end: 14, flexDirection: 'row', justifyContent: 'space-between' },
  logo: { width: 42, height: 42, borderRadius: 21 },
  // Dark glass over the picture, edged in the desert's gold.
  close: {
    width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(24,17,10,0.58)', borderColor: 'rgba(232,196,110,0.45)',
  },
})
