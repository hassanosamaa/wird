import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotFace } from '@/components/chat/Bot'
import { BAR_HEIGHT } from '@/components/GlassTabBar'
import { PressableScale } from '@/components/PressableScale'
import { usePlayer } from '@/contexts/PlayerContext'
import { useTabBar } from '@/store/tabBar'
import { useTokens } from '@/theme/ThemeProvider'

/** Room the player's card takes at the foot of a page while something is playing. */
export const PLAYER_ROOM = 140
const SIZE = 64

/** The way into «اسأل رفيقك»: the bot at the home page's bottom left (the end side, in RTL). */
export function BotFab() {
  const router = useRouter()
  const { colors, radius, shadows, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const tabBar = useTabBar((s) => s.height)
  const playing = usePlayer().current != null
  // In the corner it clears the bar alone; the height the bar reports counts the mark over its
  // middle too, which is what the player's card stands on.
  const bottom = (playing ? tabBar + PLAYER_ROOM : BAR_HEIGHT + Math.max(insets.bottom, spacing.sm)) + spacing.md
  return (
    <View style={[s.wrap, { bottom, end: spacing.md }]} pointerEvents="box-none">
      <PressableScale onPress={() => router.push('/chat' as never)} haptic="Light" scaleTo={0.9} accessibilityLabel="اسأل رفيقك">
        <View style={[s.fab, { borderRadius: radius.full, backgroundColor: colors.surfaceSolid, borderColor: colors.borderControl, ...shadows.md }]}>
          <BotFace size={SIZE - 4} />
        </View>
      </PressableScale>
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute' },
  fab: { width: SIZE, height: SIZE, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
