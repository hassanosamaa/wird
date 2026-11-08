import React, { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, useSegments } from 'expo-router'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { usePlayer } from '@/contexts/PlayerContext'
import { useTabBar } from '@/store/tabBar'
import { Crescent, Icon } from '@/components/Icons'
import { RepeatSheet, type RepeatTarget } from '@/components/RepeatSheet'
import { SURAH_NAMES } from '@/api'
import { useAyahLoop, useAyatTiming } from '@/hooks/useAyatTiming'
import { useAyahRepeat } from '@/store/ayahRepeat'


function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export function GlobalPlayer() {
  const player = usePlayer()
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const lowEnd = useLowEndDevice()
  const tabBarHeight = useTabBar((st) => st.height)
  const insets = useSafeAreaInsets()
  const segments = useSegments()

  /**
   * Whether a tab bar is actually on screen under this card.
   *
   * Asked of the route rather than of the bar's reported height, because a
   * pushed screen covers the tabs without unmounting them — that is how the
   * back gesture can slide them into view — so the bar goes on reporting its
   * height from underneath the reader all the while.
   */
  const overTabBar = segments[0] === '(tabs)' && tabBarHeight > 0

  /**
   * Where the bottom of the card sits.
   *
   * Above the tab bar where there is one, and in its place where there is
   * not — the reader and the settings have none, and the card was dropping to
   * the very bottom edge there, under the gesture bar. The same floor of
   * eight the bar itself uses, so with no bar the card comes to rest exactly
   * where it would have been rather than somewhere near it.
   */
  const liftedBy = overTabBar ? tabBarHeight : Math.max(insets.bottom, 8)

  const { current } = player

  /**
   * Repeating a single ayah is driven from here rather than from the
   * reader, so closing the page does not end the drill. A recitation is a
   * file per surah, and its number is carried on the track.
   */
  const surahId = current?.category === 'quran' ? Number(current.order) : 0

  /**
   * Skipping is for a queue someone is working through, not for a surah
   * they picked. Having chosen a reciter and a surah, the next thing
   * along is a surah they did not ask for, so the controls are not shown.
   */
  const isRecitation = current?.category === 'quran'
  const playingAyah = useAyatTiming(surahId)
  const { loop, setLoop } = useAyahRepeat()
  const [askRepeat, setAskRepeat] = useState(false)

  /** What is on repeat now, whichever kind it is. */
  const repeating: { target: RepeatTarget; times: number } | null =
    loop?.scope === 'one'
      ? { target: 'ayah', times: loop.times }
      : player.trackRepeatsLeft > 0
        ? { target: 'surah', times: player.trackRepeatsLeft + 1 }
        : null

  const applyRepeat = (target: RepeatTarget, times: number) => {
    setAskRepeat(false)
    if (target === 'surah') {
      // The two kinds would fight over the same playback, so one clears
      // the other rather than both running at once.
      setLoop(null)
      player.setTrackRepeats(times)
      return
    }
    player.setTrackRepeats(0)
    if (playingAyah == null) return
    setLoop({ scope: 'one', times, ayahNum: playingAyah, remaining: Math.max(0, times - 1) })
  }

  const clearRepeat = () => {
    setAskRepeat(false)
    setLoop(null)
    player.setTrackRepeats(0)
  }



  const onLoopFinish = useCallback(() => setLoop(null), [setLoop])
  useAyahLoop(surahId, loop, setLoop, onLoopFinish)

  if (!current) return null

  const isLive = current.duration === 'مباشر'

  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <>
      <View
        style={[
          s.container,
          {
            // Laid out as an ordinary sibling it fell underneath the bar,
            // which put the thing being listened to below the navigation
            // rather than above it.
            bottom: liftedBy + 6,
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
            {!isLive && !isRecitation && (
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
            {!isLive && !isRecitation && (
              <TouchableOpacity onPress={player.next} style={s.ctrlBtn}>
                <Icon name="next" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Dismiss: the only way to be rid of the bar short of leaving. */}
        <TouchableOpacity
          onPress={() => { setLoop(null); player.stop() }}
          hitSlop={10}
          style={s.closeBtn}
        >
          <Icon name="x" size={16} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* What is being repeated, and how many times are left. */}
        {!isLive ? (
          <TouchableOpacity
            onPress={() => setAskRepeat(true)}
            hitSlop={8}
            style={[
              s.rateBtn,
              {
                borderColor: repeating ? colors.primary : colors.border,
                backgroundColor: repeating ? alpha(colors.primary, 0.12) : 'transparent',
              },
            ]}
          >
            <Icon
              name="repeat"
              size={13}
              color={repeating ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                s.rateText,
                { color: repeating ? colors.primary : colors.textSecondary },
              ]}
            >
              {repeating ? toArabicNum(repeating.times) + '×' : 'تكرار'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* The live badge, where the save button used to be: saving a
            recitation belongs on its own page, not on a bar that follows
            the reader around. */}
        {isLive ? (
          <View style={s.liveTag}>
            <View style={[s.liveDotSm, { backgroundColor: colors.primaryLight }]} />
            <Text style={[s.liveTagText, { color: colors.primaryLight }]}>مباشر</Text>
          </View>
        ) : null}
        </View>
      </View>

      <RepeatSheet
        visible={askRepeat}
        surahName={current.category === 'quran' ? (SURAH_NAMES[surahId] ?? current.title) : current.title}
        ayahNum={playingAyah}
        current={repeating}
        onConfirm={applyRepeat}
        onClear={clearRepeat}
        onClose={() => setAskRepeat(false)}
      />
    </>
  )
}

const s = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 10,
    right: 10,
    // Above the tab bar, below the settings panel.
    zIndex: 30,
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
  closeBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 42,
  },
  rateText: { fontSize: 12, fontWeight: '600' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDotSm: { width: 6, height: 6, borderRadius: 3 },
  liveTagText: { fontSize: 11, fontWeight: '500' },
})
