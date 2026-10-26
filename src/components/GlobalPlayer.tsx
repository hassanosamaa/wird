import React from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { usePlayer } from '@/contexts/PlayerContext'
import { Crescent, Icon } from '@/components/Icons'

const RATES = [0.75, 1, 1.25, 1.5, 2]

export function GlobalPlayer() {
  const player = usePlayer()
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const lowEnd = useLowEndDevice()

  const { current } = player
  if (!current) return null

  const isLive = current.duration === 'مباشر'
  const rateIdx = RATES.indexOf(player.rate)
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <View
      style={[
        s.container,
        {
          borderRadius: radius.xl,
          borderWidth,
          borderColor: colors.glassBorder,
          overflow: 'hidden',
          ...shadows.md,
        },
      ]}
    >
      {/* Glass background */}
      {!lowEnd ? (
        <BlurView
          intensity={colors.glassBlurIntensity}
          tint={colors.glassTint}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassBackground }]}
      />

      {/* Progress bar */}
      <View style={[s.barTrack, { backgroundColor: colors.separator }]}>
        {!isLive && (
          <View
            style={[
              s.barFill,
              { width: `${player.progress * 100}%`, backgroundColor: colors.primary },
            ]}
          />
        )}
        {isLive && player.playing && (
          <View style={[s.barFill, { width: '100%', backgroundColor: colors.secondary, opacity: 0.4 }]} />
        )}
      </View>

      <View style={s.inner}>
        {/* Track info */}
        <TouchableOpacity
          style={s.trackInfo}
          onPress={() => {
            if (!isLive) router.push(`/audio/${current.slug}`)
          }}
          activeOpacity={isLive ? 1 : 0.7}
        >
          <View
            style={[
              s.albumArt,
              {
                backgroundColor: alpha(colors.primary, 0.12),
                borderColor: alpha(colors.secondary, 0.30),
              },
            ]}
          >
            <Crescent size={28} color={colors.secondary} />
            {isLive && player.playing && (
              <View style={[s.liveDot, { backgroundColor: colors.secondary }]} />
            )}
          </View>
          <View style={s.trackText}>
            <Text style={[s.trackTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {current.title}
            </Text>
            <Text style={[s.trackSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {current.sheikh}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Controls */}
        <View style={s.controls}>
          {!isLive && (
            <TouchableOpacity onPress={player.prev} style={s.ctrlBtn}>
              <Icon name="prev" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={player.toggle}
            style={[s.playBtn, { backgroundColor: colors.primary, ...shadows.primary }]}
          >
            <Icon name={player.playing ? 'pause' : 'play'} size={22} color={colors.textOnPrimary} />
          </TouchableOpacity>
          {!isLive && (
            <TouchableOpacity onPress={player.next} style={s.ctrlBtn}>
              <Icon name="next" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Rate / Live badge */}
        {!isLive ? (
          <TouchableOpacity
            onPress={() => player.setRate(RATES[(rateIdx + 1) % RATES.length])}
            style={[s.rateBtn, { borderColor: colors.border }]}
          >
            <Text style={[s.rateText, { color: colors.secondary }]}>{player.rate}×</Text>
          </TouchableOpacity>
        ) : (
          <View style={s.liveTag}>
            <View style={[s.liveDotSm, { backgroundColor: colors.primaryLight }]} />
            <Text style={[s.liveTagText, { color: colors.primaryLight }]}>مباشر</Text>
          </View>
        )}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  container: {
    marginHorizontal: 10,
    marginBottom: 6,
  },
  barTrack: { height: 3 },
  barFill: { height: '100%' },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  trackInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  albumArt: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  trackText: { flex: 1, alignItems: 'flex-end' },
  trackTitle: { fontSize: 13, fontWeight: '600', textAlign: 'right' },
  trackSub: { fontSize: 11, textAlign: 'right' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ctrlBtn: { padding: 8 },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 42,
    alignItems: 'center',
  },
  rateText: { fontSize: 12, fontWeight: '600' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDotSm: { width: 6, height: 6, borderRadius: 3 },
  liveTagText: { fontSize: 11, fontWeight: '500' },
})
