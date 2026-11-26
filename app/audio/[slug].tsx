import React, { useEffect, useMemo, useRef, useState } from 'react'
import { confirmRemoveDownload } from '@/components/AppAlert'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  I18nManager, Image, Platform, StyleSheet, Text, View,
  type GestureResponderEvent,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { usePlayer } from '@/contexts/PlayerContext'
import { useDownloads } from '@/store/downloads'
import { Icon, type IconName } from '@/components/Icons'
import { DownloadRing } from '@/components/DownloadRing'
import { PressableScale } from '@/components/PressableScale'
import { Screen, ScreenHeader, EmptyState } from '@/components/ui'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'
import { artFor } from '@/soundArt'
import { lookupAudio } from '@/audioRegistry'
import { useScrub } from '@/hooks/useScrub'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function clock(seconds: number): string {
  if (!seconds || !isFinite(seconds) || seconds < 0) return toArabicNum('0:00')
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(Math.floor(seconds % 60)).padStart(2, '0')
  return toArabicNum(h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`)
}

/**
 * One recitation, shown the way a player on a phone's lock screen shows a
 * song: its picture, blurred, filling the page; the same picture sharp in a
 * card; the name, a thin bar to move through it, and the three buttons.
 *
 * Always in the dark scope — it is a picture behind it, and light ink on it.
 */
export default function AudioDetailScreen() {
  return (
    <ThemeScope mode="dark">
      <StatusBar style="light" />
      <AudioDetail />
    </ThemeScope>
  )
}

function AudioDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const player = usePlayer()
  const { colors, radius, typography } = useTokens()
  const downloads = useDownloads((s) => s.items)

  const item: AudioItem | null = useMemo(() => {
    if (player.current?.slug === slug) return player.current
    const fromQueue = player.queue.find((a) => a.slug === slug)
    if (fromQueue) return fromQueue
    const opened = lookupAudio(slug)
    if (opened) return opened.item
    const saved = downloads.find((d) => d.id === slug)
    if (saved) {
      return {
        slug: saved.id,
        title: saved.title,
        sheikh: saved.reciterName ?? '',
        category: 'quran',
        parentId: '',
        order: saved.surahId ?? 0,
        duration: '--:--',
        size: String(saved.size),
        description: '',
        published: true,
        version: 1,
        url: saved.localUri,
      }
    }
    return null
  }, [slug, player.current, player.queue, downloads])

  const insets = useSafeAreaInsets()
  const router = useRouter()

  /**
   * Following the player to the next track. When what this page shows was
   * playing and the player moves on — the next or previous button, or the
   * track ending — the page moves with it rather than staying on the old one.
   */
  const shownWasPlaying = useRef(player.current?.slug === slug)
  useEffect(() => {
    const now = player.current?.slug
    if (now && now !== slug && shownWasPlaying.current) {
      router.setParams({ slug: now })
      return
    }
    shownWasPlaying.current = now === slug
  }, [player.current?.slug, slug, router])
  const [area, setArea] = useState({ w: 0, h: 0 })
  const [availH, setAvailH] = useState(0)
  const [restH, setRestH] = useState(0)

  // The finger is followed on the bar and the audio moved once, on letting go.
  const seekBar = useScrub((f) => { if (player.current?.slug === slug) player.seek(f) })
  const volBar = useScrub((f) => player.setVolume(f), true)

  if (!item) {
    return (
      <Screen>
        <ScreenHeader title="تفاصيل المقطع" />
        <EmptyState
          icon="search"
          title="لم يُعثر على هذا المقطع"
          hint="شغّل المقطع من قائمته لعرض تفاصيله."
        />
      </Screen>
    )
  }

  const art = artFor(item.slug)
  const isCurrent = player.current?.slug === slug
  const isPlaying = isCurrent && player.playing
  const isDownloaded = downloads.some((d) => d.id === item.slug)
  const dlProgress = player.downloading.get(item.slug)
  const isDownloading = dlProgress !== undefined

  const duration = isCurrent ? player.duration : 0
  const elapsed = isCurrent ? player.currentTime : 0
  const progress = isCurrent ? player.progress : 0


  const isLive = item.duration === 'مباشر'

  const togglePlay = () => {
    if (isCurrent) { player.toggle(); return }
    const queue = lookupAudio(item.slug)?.queue
      ?? (player.queue.some((a) => a.slug === item.slug) ? player.queue : undefined)
    player.play(item, queue)
  }

  return (
    <Screen
      pattern={false}
      backdrop={
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image source={art} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={28} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha('#000000', 0.45) }]} />
        </View>
      }
    >
      <ScreenHeader title="" />

      {/* No scrolling: the card is the height of the screen below the header. */}
      <View
        style={[s.content, { paddingBottom: insets.bottom + 12 }]}
        onLayout={(e) => setAvailH(e.nativeEvent.layout.height - 4 - (insets.bottom + 12))}
      >
        <View
          style={[
            s.card,
            {
              borderRadius: radius.xl * 1.6,
              borderColor: alpha('#FFFFFF', 0.22),
            },
          ]}
        >
          {/* Frosted glass: the blurred picture behind shows through a pale
              tint, with a lit top edge. iOS blurs live; Android's live blur
              needs more native setup than an update can carry, and over an
              already-blurred backdrop the tint reads the same. */}
          {Platform.OS === 'ios' ? (
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          ) : null}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha('#FFFFFF', 0.08) }]} />
          <LinearGradient
            colors={[alpha('#FFFFFF', 0.16), alpha('#FFFFFF', 0)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.6, y: 0.6 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          {/* The picture is the same square the bar below shows, as large as
              the space the rest leaves allows, and centred in it. */}
          <View
            style={s.artArea}
            onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          >
            {area.w > 0 ? (() => {
              // A square, the card's full width — unless the screen is too
              // short for that, when it gives way so nothing needs scrolling.
              const room = availH > 0 && restH > 0 ? availH - restH : area.w
              const side = Math.floor(Math.max(140, Math.min(area.w, room)))
              const box = { width: side, height: side }
              return (
                <View style={[s.art, { ...box, borderRadius: radius.xl }]}>
                  {/* Sized in pixels rather than absoluteFill or percentages:
                      on Android the image grew past the box and pinned to its
                      top corner, which showed only a blurry slice of it. */}
                  <Image source={art} style={box} resizeMode="cover" />
                </View>
              )
            })() : null}
          </View>

          {/* Everything under the picture, measured so the picture knows how much room is left. */}
          <View style={s.below} onLayout={(e) => setRestH(Math.round(e.nativeEvent.layout.height) + 36 + 4)}>
          {/* ── Name, and the save button where a lock screen puts its output switch ── */}
          <View style={s.infoRow}>
            <View style={s.flex}>
              <Text style={[s.kicker, { color: colors.textSecondary }]}>
                {isLive ? '● بث مباشر' : item.category === 'quran' ? 'تلاوة' : 'استماع'}
              </Text>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.title }]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              {item.sheikh ? (
                <Text style={[s.sheikh, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.sheikh}
                </Text>
              ) : null}
            </View>

            {isLive ? null : item.asset == null && isDownloading ? (
              // Under way: the ring fills as it arrives, and tapping it stops it.
              <View style={s.saveBtn}>
                <View style={s.center}>
                  <DownloadRing
                    progress={dlProgress}
                    size={32}
                    color={colors.textPrimary}
                    onCancel={() => player.cancelDownload(item.slug)}
                  />
                  {dlProgress >= 0 ? (
                    <Text style={[s.dlPct, { color: colors.textSecondary }]}>
                      {toArabicNum(Math.round(dlProgress * 100))}٪
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : item.asset == null ? (
              <PressableScale
                onPress={() => (isDownloaded
                  ? confirmRemoveDownload(item.title, () => player.removeDownload(item.slug))
                  : player.download(item))}
                haptic="Light"
                scaleTo={0.9}
                accessibilityLabel={isDownloaded ? 'حذف التحميل' : 'تحميل'}
              >
                <View style={s.saveBtn}>
                  <Icon
                    name={isDownloaded ? 'check' : 'download'}
                    size={24}
                    color={isDownloaded ? colors.success : colors.textPrimary}
                  />
                </View>
              </PressableScale>
            ) : (
              <View style={s.saveBtn}>
                <Icon name="check" size={24} color={colors.success} />
              </View>
            )}
          </View>

          {/* ── Where in it: a thin line, the whole row is the target ── */}
          {/* A live stream has no length to move through. */}
          {isLive ? null : (<>
          <View
            ref={seekBar.ref}
            style={s.seekArea}
            {...seekBar.handlers}
            pointerEvents={isCurrent ? 'auto' : 'none'}
          >
            <Bar value={seekBar.shown ?? progress} active={seekBar.drag != null} />
          </View>
          <View style={s.timeRow}>
            <Text style={[s.time, { color: colors.textSecondary }]}>
              {clock(seekBar.shown != null ? seekBar.shown * duration : elapsed)}
            </Text>
            <Text style={[s.time, { color: colors.textSecondary }]}>
              {/* The mark keeps the minus on the left of the digits in an Arabic line. */}
              {duration > 0 ? `‎-${clock(duration - elapsed)}` : item.duration && item.duration !== '--:--' ? toArabicNum(item.duration) : ''}
            </Text>
          </View>
          </>)}

          {/* ── Back, play, forward ── */}
          <View style={s.controls}>
            {isLive ? null : (
              <Control icon="rewind" label="السابق" onPress={player.prev} />
            )}
            <PressableScale
              onPress={togglePlay}
              haptic="Medium"
              scaleTo={0.9}
              accessibilityLabel={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              <View style={s.playBtn}>
                <Icon name={isPlaying ? 'pause' : 'play'} size={48} color={colors.textPrimary} />
              </View>
            </PressableScale>
            {isLive ? null : (
              <Control icon="forward" label="التالي" onPress={player.next} />
            )}
          </View>

          {/* ── Volume ── */}
          <View style={s.volumeRow}>
            <Icon name="volumeLow" size={20} color={colors.textPrimary} />
            <View
              ref={volBar.ref}
              style={s.volumeArea}
              {...volBar.handlers}
            >
              <Bar value={volBar.shown ?? player.volume} active={volBar.drag != null} small />
            </View>
            <Icon name="volumeHigh" size={20} color={colors.textPrimary} />
          </View>
          </View>
        </View>
      </View>
    </Screen>
  )

  /**
   * A slider bar: a pale track, the part done filled in the accent from where
   * an Arabic line starts (the right), and a round knob riding its end. Under
   * a finger it thickens and the knob grows.
   */
  function Bar({ value, active, small = false }: { value: number; active: boolean; small?: boolean }) {
    const pct = `${Math.max(0, Math.min(100, value * 100))}%` as const
    const h = active ? 8 : small ? 4 : 5
    const knob = active ? 18 : small ? 10 : 13
    const tint = small ? colors.textPrimary : colors.primary
    return (
      <View style={{ height: knob, justifyContent: 'center' }}>
        <View style={[s.track, { height: h, borderRadius: h / 2, backgroundColor: alpha('#FFFFFF', 0.2) }]}>
          <View style={[s.fill, { width: pct, borderRadius: h / 2, backgroundColor: tint }]} />
        </View>
        <View
          style={[
            s.knob,
            {
              width: knob,
              height: knob,
              borderRadius: knob / 2,
              start: pct,
              marginStart: -knob / 2,
              backgroundColor: '#FFFFFF',
              borderColor: tint,
              borderWidth: small ? 0 : 2,
            },
          ]}
        />
      </View>
    )
  }

  function Control({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
    return (
      <PressableScale
        onPress={onPress}
        haptic="Light"
        scaleTo={0.88}
        disabled={!isCurrent}
        accessibilityLabel={label}
      >
        <View style={[s.skipBtn, { opacity: isCurrent ? 1 : 0.4 }]}>
          {/* Mirrored, so "back" points the way an Arabic line runs back. */}
          <View style={s.mirror}>
            <Icon name={icon} size={40} color={colors.textPrimary} />
          </View>
        </View>
      </PressableScale>
    )
  }
}

const s = StyleSheet.create({
  // The card sits in the middle of the screen at its own height, as on a lock screen.
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 4, justifyContent: 'center' },
  flex: { flex: 1 },
  center: { alignItems: 'center' },
  card: { padding: 18, gap: 4, overflow: 'hidden', borderWidth: 1 },
  // Inside the card's padding of 18 on every side, so the frame round it is even.
  artArea: { alignItems: 'center' },
  below: { gap: 4 },
  art: { overflow: 'hidden' },
  artImg: { width: '100%', height: '100%' },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  kicker: { fontSize: 13 },
  title: { fontWeight: '800', marginTop: 2 },
  sheikh: { fontSize: 17, marginTop: 2 },
  saveBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dlPct: { fontSize: 10, marginTop: 2 },

  seekArea: { height: 26, justifyContent: 'center', marginTop: 6 },
  track: { overflow: 'hidden' },
  // 'start' is what lands on the right of the screen here: under the forced
  // Arabic layout 'right' itself is swapped to the left. The finger is read
  // from the bar's real right edge on screen, in useScrub.
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
  knob: {
    position: 'absolute',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  time: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },

  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 6,
  },
  skipBtn: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  playBtn: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center' },
  mirror: { transform: [{ scaleX: -1 }] },

  volumeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  volumeArea: { flex: 1, height: 28, justifyContent: 'center' },
})
