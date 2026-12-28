import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { Medal } from '@/components/Medal'
import { TrackMedal } from '@/components/achievements/TrackMedal'
import { useAchievements } from '@/store/achievements'
import { toArabicNum } from '@/achievements/tracks'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** How many medals sit beside the games button before the rest fold into a count. */
const SHOWN = 3

/**
 * The medals still in hand — not given up — small, beside the games button,
 * with «+N» for the rest. Any tap opens «أوسمتي».
 */
export function MedalStrip() {
  const awards = useAchievements((s) => s.awards)
  const router = useRouter()
  const { colors, isDark } = useTokens()
  const gold = isDark ? '#E8C46E' : colors.primary

  // The highest first, the newest among equals.
  const kept = Object.values(awards).filter((a) => !a.donation).sort((a, b) => b.step - a.step || b.at - a.at)
  const shown = kept.slice(0, SHOWN)
  const rest = kept.length - shown.length
  const open = () => router.push('/medals' as never)

  return (
    <PressableScale onPress={open} haptic="Light" scaleTo={0.92} accessibilityLabel="أوسمتي">
      <View style={s.strip}>
        {shown.length ? (
          shown.map((a) => <TrackMedal key={a.id} track={a.track} cat={a.cat} step={a.step} size={24} />)
        ) : (
          // None in hand: one dim medal, so the way to them is there from the first day.
          <Medal tier={0} glyph={{ ion: 'star' }} size={24} />
        )}
        {rest > 0 ? (
          <View style={[s.more, { borderColor: alpha(gold, 0.6), backgroundColor: alpha(colors.bgFrom, isDark ? 0.6 : 0.9) }]}>
            <Text style={[s.moreTxt, { color: gold }]}>+{toArabicNum(rest)}</Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  more: { height: 24, minWidth: 24, paddingHorizontal: 5, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  moreTxt: { fontSize: 11, fontWeight: '800' },
})
