import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { HabibScene } from '@/components/HabibScene'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { HABIB_TITLE, refreshHabib, useHabibEpisodes } from '@/habibAudio'
import { useHabibPlay } from '@/hooks/useHabibPlay'
import { toArabicNum } from '@/memorizeMap'
import { nextEpisode, useHabibDone } from '@/store/habibDone'
import { useTokens } from '@/theme/ThemeProvider'

const HEIGHT = 128
/** How much of the card's width the picture takes, and how much of it the words keep clear of. */
const ART = 0.62
const CLEAR = 0.47

/**
 * The home page's way into «الحبيب… كأنك تراه»: its name and the episode
 * reached, with its moving picture at the far end fading toward the words, as on
 * «سنة اليوم», and a line along the foot for how far into the episode. The small
 * play button carries on from there without leaving the page; the rest opens it.
 */
export function HabibCard() {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const [w, setW] = useState(0)

  // The episode reached, or the next one not done once it is.
  const { items, count } = useHabibEpisodes()
  useEffect(() => { void refreshHabib() }, [])
  const { play, at, reached, isPlaying } = useHabibPlay()
  const done = useHabibDone((s) => s.done)
  const now = at ? nextEpisode(items, at, !!reached?.done, isPlaying(at), done) : null
  const sub = now ? `${toArabicNum(now.order)}. ${now.title}` : `بودكاست السيرة · ${count}`
  // Nothing heard yet, or all of it done: from the first.
  const next = now ?? items[0]
  const on = isPlaying(next)
  const share = reached && !reached.done && now === at ? Math.min(1, reached.share) : null

  return (
    <PressableScale
      onPress={() => router.push('/habib' as never)}
      scaleTo={0.985}
      accessibilityLabel={`${HABIB_TITLE}، ${sub}`}
    >
      <View
        style={[s.card, { borderRadius: radius.xl, borderColor: colors.borderStrong }]}
        onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      >
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
        {w ? <HabibScene width={Math.round(w * ART)} height={HEIGHT} /> : null}
        <View style={{ padding: spacing.md, paddingEnd: w * CLEAR }}>
          <Text
            style={[s.title, { color: colors.primary, fontFamily: typography.arabicBookBold, fontSize: typography.title }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {HABIB_TITLE}
          </Text>
          <View style={s.foot}>
            <Text style={[s.sub, { color: colors.textSecondary, fontSize: typography.caption }]} numberOfLines={2}>{sub}</Text>
            <PressableScale
              onPress={() => play(next)}
              haptic="Medium"
              scaleTo={0.88}
              accessibilityLabel={`${on ? 'إيقاف' : 'تشغيل'} الحلقة ${toArabicNum(next.order)}، ${next.title}`}
            >
              <View style={s.playHit}>
                <View style={[s.playDisc, { borderRadius: radius.full, backgroundColor: colors.surface, borderColor: colors.borderControl }]}>
                  <Icon name={on ? 'pause' : 'play'} size={14} color={colors.primary} />
                </View>
              </View>
            </PressableScale>
          </View>
        </View>
        {share != null ? (
          <View style={[s.track, { backgroundColor: colors.border }]}>
            <View style={[s.fill, { width: `${share * 100}%`, backgroundColor: colors.primary }]} />
          </View>
        ) : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  card: { minHeight: HEIGHT, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  title: { lineHeight: 40, textAlign: 'left' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sub: { flex: 1, lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
  // A finger's width to press, around a small disc.
  playHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  playDisc: { width: 32, height: 32, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  track: { position: 'absolute', start: 0, end: 0, bottom: 0, height: 3 },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
})
