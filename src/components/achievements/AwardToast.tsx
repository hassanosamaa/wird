import React, { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { TrackMedal } from './TrackMedal'
import { useAchievements, type Award } from '@/store/achievements'
import { reasonOf } from '@/achievements/tracks'
import { worthOf } from './AwardCard'
import { useTokens } from '@/theme/ThemeProvider'

/** How long each new medal stays on screen. */
const SHOW_MS = 3800

/**
 * A new medal, announced at the top of whatever screen the reader is on:
 * its picture, its name and its points, one after another when several come
 * at once. A tap opens the medal.
 */
export function AwardToast() {
  const fresh = useAchievements((s) => s.fresh)
  const awards = useAchievements((s) => s.awards)
  const dropFresh = useAchievements((s) => s.dropFresh)
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colors, radius, shadows } = useTokens()
  const y = useRef(new Animated.Value(-160)).current
  const [shown, setShown] = useState<Award | null>(null)

  const nextId = fresh[0]
  useEffect(() => {
    if (shown || !nextId) return
    const a = awards[nextId]
    if (!a) { dropFresh(nextId); return }
    setShown(a)
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 8 }).start()
    const t = setTimeout(() => hide(a.id), SHOW_MS)
    return () => clearTimeout(t)
  }, [nextId, shown])

  const hide = (id: string) => {
    Animated.timing(y, { toValue: -160, duration: 220, useNativeDriver: true }).start(() => {
      dropFresh(id)
      setShown(null)
    })
  }

  if (!shown) return null
  return (
    <Animated.View pointerEvents="box-none" style={[s.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
      <PressableScale
        onPress={() => { hide(shown.id); router.push('/medals' as never) }}
        haptic="Light"
        scaleTo={0.98}
      >
        <View style={[s.card, { backgroundColor: colors.surfaceSolid, borderColor: colors.primary, borderRadius: radius.xl, ...shadows.lg }]}>
          <TrackMedal track={shown.track} cat={shown.cat} step={shown.step} size={46} />
          <View style={s.flex}>
            <Text style={[s.kicker, { color: colors.primary }]}>حصلت على وسام جديد!</Text>
            <Text style={[s.name, { color: colors.textPrimary }]} numberOfLines={2}>{shown.name}</Text>
            <Text style={[s.meta, { color: colors.textSecondary }]} numberOfLines={2}>عشان {reasonOf(shown.track, shown.step)}</Text>
            <Text style={[s.meta, { color: colors.primary, fontWeight: '800' }]}>{worthOf(shown)}</Text>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', start: 12, end: 12, zIndex: 50, elevation: 50 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1.5 },
  flex: { flex: 1 },
  kicker: { fontSize: 12, fontWeight: '900', textAlign: 'left' },
  name: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  meta: { fontSize: 11.5, marginTop: 1, textAlign: 'left' },
})
