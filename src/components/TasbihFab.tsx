import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTabBar } from '@/store/tabBar'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'

/** Room the player bar takes when something is playing. */
const PLAYER_ROOM = 76

/** The beads, a thumb's reach away on the home screen. */
export function TasbihFab() {
  const router = useRouter()
  const { colors, shadows } = useTokens()
  const insets = useSafeAreaInsets()
  const tabBar = useTabBar((s) => s.height)
  const playing = usePlayer().current != null

  const bottom = (tabBar || Math.max(insets.bottom, 8)) + 12 + (playing ? PLAYER_ROOM : 0)

  return (
    <View style={[s.fabWrap, { bottom }]} pointerEvents="box-none">
      <PressableScale onPress={() => router.push('/tasbih/quick' as never)} haptic="Light" scaleTo={0.9}>
        <View style={[s.fab, { backgroundColor: colors.primary, ...shadows.lg }]}>
          <Icon name="beads" size={26} color={colors.textOnPrimary} />
        </View>
      </PressableScale>
      {/* The quiz, under the beads — outlined, so the one gold fill stays the beads'. */}
      <PressableScale onPress={() => router.push('/trivia' as never)} haptic="Light" scaleTo={0.9}>
        <View
          style={[
            s.fab,
            { backgroundColor: colors.surfaceSolid, borderColor: colors.secondary, borderWidth: 1.5, ...shadows.lg },
          ]}
        >
          <Icon name="trophy" size={24} color={colors.secondary} />
        </View>
      </PressableScale>
    </View>
  )
}

const s = StyleSheet.create({
  fabWrap: { position: 'absolute', start: 16, gap: 12 },
  fab: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
})
