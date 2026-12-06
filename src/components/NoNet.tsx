import React, { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useEvent } from 'expo'
import type { VideoPlayer, VideoSource } from 'expo-video'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'

type Source = Exclude<VideoSource, null | number | string> & { uri?: string }

/**
 * Whether the video's own address can be reached: any answer at all, even
 * a refusal, means the phone is online. A file on the phone needs no net.
 */
async function reachable(uri: string | undefined): Promise<boolean> {
  if (!uri || !/^https?:/i.test(uri)) return true
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 6000)
  try {
    await fetch(uri, { method: 'HEAD', signal: ctl.signal })
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

/**
 * Tells a video screen when there is no connection: checked as the video
 * opens, when the player fails, and when it has been loading too long.
 * While offline it keeps checking, and picks the video up again by itself
 * once the net is back.
 */
export function useNoNet(player: VideoPlayer, source: Source | null) {
  const [offline, setOffline] = useState(false)
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  const uri = source?.uri
  const src = useRef(source)
  src.current = source

  const resume = useCallback(() => {
    setOffline(false)
    if (!src.current) return
    try {
      player.replace(src.current)
      player.play()
    } catch { /* released */ }
  }, [player])

  const check = useCallback(async () => {
    const ok = await reachable(uri)
    setOffline(!ok)
    return ok
  }, [uri])

  // As it opens.
  useEffect(() => { setOffline(false); if (uri) check() }, [uri])

  // When it fails, or hangs loading.
  useEffect(() => {
    if (!uri) return
    if (status === 'error') { check(); return }
    if (status !== 'loading') return
    const t = setTimeout(check, 8000)
    return () => clearTimeout(t)
  }, [status, uri])

  // Offline: look again every few seconds, and carry on when it is back.
  useEffect(() => {
    if (!offline) return
    const t = setInterval(async () => { if (await reachable(uri)) resume() }, 4000)
    return () => clearInterval(t)
  }, [offline, uri])

  const retry = useCallback(async () => { if (await reachable(uri)) resume() }, [uri, resume])

  return { offline, retry }
}

/** Over the picture: there is no connection, and a button to try again. */
export function NoNetOverlay({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={s.cover}>
      <Icon name="offline" size={34} color="#FFFFFF" />
      <Text style={s.title}>مفيش اتصال بالنت</Text>
      <Text style={s.sub}>اتأكد إن النت شغّال، والفيديو هيكمّل لوحده أول ما يرجع</Text>
      <PressableScale onPress={onRetry} haptic="Light" scaleTo={0.95} accessibilityLabel="جرّب تاني">
        <View style={s.btn}><Text style={s.btnTxt}>جرّب تاني</Text></View>
      </PressableScale>
    </View>
  )
}

/** Over a video, in either theme: white on black. */
const s = StyleSheet.create({
  cover: {
    position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: 'rgba(0,0,0,0.82)',
    alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 32,
  },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 18, color: '#FFFFFF', textAlign: 'center' },
  sub: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, color: 'rgba(255,255,255,0.75)', textAlign: 'center', lineHeight: 20 },
  btn: {
    marginTop: 8, minHeight: 44, paddingHorizontal: 22, borderRadius: 22, justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
  },
  btnTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, color: '#FFFFFF' },
})
