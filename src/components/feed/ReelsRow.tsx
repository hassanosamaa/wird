import React, { useEffect } from 'react'
import { FlatList, Image, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { reelPoster, refreshReels, useReels, type Reel } from '@/reels'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, darkTheme } from '@/theme/tokens'

const W = 112
const H = 199

/**
 * «ريلز», over the day's posts: a card for each, sliding sideways, newest
 * first. Only pictures — no video is fetched until one is opened.
 */
export function ReelsRow({ onOpen }: { onOpen: () => void }) {
  const router = useRouter()
  const { colors, spacing, typography } = useTokens()
  const reels = useReels((s) => s.reels)
  const seen = useReels((s) => s.seen)
  useEffect(() => { void refreshReels() }, [])
  if (!reels.length) return null

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[s.head, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.subtitle, paddingHorizontal: spacing.md }]}>
        ريلز
      </Text>
      <FlatList
        horizontal
        data={reels}
        keyExtractor={(r) => r.file}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}
        initialNumToRender={4}
        windowSize={3}
        extraData={seen}
        renderItem={({ item }) => (
          <Card
            reel={item}
            fresh={!seen[item.file]}
            onPress={() => { onOpen(); router.push(`/reels?file=${item.file}` as never) }}
          />
        )}
      />
    </View>
  )
}

/** Edged in gold until it is opened. */
function Card({ reel, fresh, onPress }: { reel: Reel; fresh: boolean; onPress: () => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96} accessibilityLabel={`ريل: ${reel.title}${fresh ? '، جديد' : ''}`}>
      <View style={[s.card, { borderRadius: radius.lg, backgroundColor: colors.surfaceSolid }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={{ uri: reelPoster(reel) }} style={s.art} resizeMode="cover" />
        <LinearGradient colors={['transparent', alpha('#000000', 0.8)]} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
        {/* Light in every theme: the words are on the picture. */}
        <Text numberOfLines={3} style={[s.title, { color: darkTheme.colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.caption, padding: spacing.sm }]}>
          {reel.title}
        </Text>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, borderWidth: fresh ? 2 : 1, borderColor: fresh ? colors.primary : colors.borderControl }]}
        />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  head: { textAlign: 'left' },
  card: { width: W, height: H, overflow: 'hidden', justifyContent: 'flex-end' },
  art: { position: 'absolute', top: 0, start: 0, width: W, height: H },
  title: { lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
})
