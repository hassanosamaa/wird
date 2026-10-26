import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle, useSharedValue, withTiming, useReducedMotion,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const VISIBLE_MS = 4000

/**
 * Surfaces a failed download. Without this a download that fails — no space,
 * dead URL, lost connection — would just silently never appear.
 */
export function DownloadToast() {
  const { downloadError, clearDownloadError } = usePlayer()
  const { colors, radius, shadows } = useTokens()
  const insets = useSafeAreaInsets()
  const reducedMotion = useReducedMotion()

  const opacity = useSharedValue(0)
  const translateY = useSharedValue(20)

  useEffect(() => {
    if (!downloadError) return

    if (reducedMotion) {
      opacity.value = 1
      translateY.value = 0
    } else {
      opacity.value = withTiming(1, { duration: 200 })
      translateY.value = withTiming(0, { duration: 200 })
    }

    const t = setTimeout(clearDownloadError, VISIBLE_MS)
    return () => clearTimeout(t)
  }, [downloadError, clearDownloadError, opacity, translateY, reducedMotion])

  useEffect(() => {
    if (downloadError) return
    opacity.value = reducedMotion ? 0 : withTiming(0, { duration: 150 })
    translateY.value = 20
  }, [downloadError, opacity, translateY, reducedMotion])

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }))

  if (!downloadError) return null

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[s.wrap, { bottom: insets.bottom + 150 }, animated]}
    >
      <View
        style={[
          s.toast,
          {
            borderRadius: radius.lg,
            backgroundColor: colors.surfaceSolid,
            borderColor: alpha(colors.error, 0.4),
            ...shadows.lg,
          },
        ]}
      >
        <PressableScale onPress={clearDownloadError} haptic="Light" scaleTo={0.9}>
          <Icon name="x" size={16} color={colors.textSecondary} />
        </PressableScale>

        <Text style={[s.text, { color: colors.textPrimary }]} numberOfLines={2}>
          {downloadError}
        </Text>

        <Icon name="download" size={18} color={colors.error} />
      </View>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 200 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  text: { flex: 1, fontSize: 13, textAlign: 'right', fontWeight: '600' },
})
