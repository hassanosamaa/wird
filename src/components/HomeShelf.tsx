import React, { useEffect, useState } from 'react'
import {
  Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import type { PrayerTimings } from '@/api'
import { SURAH_NAMES } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { useLastListen } from '@/store/lastListen'
import { useQuranStore } from '@/store/quran'
import { stationAt, streamItem } from '@/components/TimedRadio'
import { artFor } from '@/soundArt'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const RADIO_ART = require('../../assets/bgSounds/RadioBg.jpg')
const MUSHAF_ART = require('../../assets/bgSounds/quranMiniCard.jpg')
const TADABBUR_ART = require('../../assets/bgSounds/memorizeBg.jpg')

const CARD_W = 136
const ART_H = 92

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** "باقي ١٢ د" — how long is left in a recitation. */
function leftLabel(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60))
  if (mins < 60) return `باقي ${toArabicNum(mins)} د`
  return `باقي ${toArabicNum(Math.floor(mins / 60))} س ${toArabicNum(mins % 60)} د`
}

/**
 * The things to pick back up, as a row of picture cards that scrolls
 * sideways: the station for this hour, the place the reading stopped, the
 * tadabbur indexes, and the last recitation listened to, where it left off.
 */
export function HomeShelf({ timings }: { timings?: PrayerTimings }) {
  const router = useRouter()
  const player = usePlayer()
  const { colors } = useTokens()
  const { lastRead, bookmarks } = useQuranStore()
  const lastListen = useLastListen((s) => s.entry)

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  // ── The station ───────────────────────────────────────────────────
  const st = stationAt(timings, now)
  const radio = streamItem(st)
  const radioOn = player.current?.slug === radio.slug && player.playing

  // ── The reading: a flag put down outranks where the page was left ──
  const flagged = bookmarks[0]
  const resume = flagged
    ? { surahId: flagged.surahId, ayahNum: flagged.ayahNum, name: flagged.surahName }
    : lastRead
      ? { surahId: lastRead.surahId, ayahNum: lastRead.ayahNum, name: lastRead.surahName }
      : null

  // ── The listening: not while it is the very thing already playing ──
  const listening =
    lastListen && lastListen.item.slug !== player.current?.slug ? lastListen : null

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled
      style={s.scroll}
      contentContainerStyle={s.row}
    >
      <ShelfCard
        art={RADIO_ART}
        kicker="إذاعة الوقت"
        kickerIcon="radio"
        title={`إذاعة ${st.short}`}
        meta={st.span}
        badge="● مباشر"
        play={radioOn ? 'pause' : 'play'}
        onPress={() => (player.current?.slug === radio.slug ? player.toggle() : player.play(radio))}
      />

      <ShelfCard
        art={MUSHAF_ART}
        kicker="المصحف"
        kickerIcon="mushaf"
        title={resume ? (SURAH_NAMES[resume.surahId] ?? resume.name) : 'ابدأ المصحف'}
        meta={resume ? `الآية ${toArabicNum(resume.ayahNum)}` : 'سورة الفاتحة'}
        onPress={() =>
          router.push(
            (resume ? `/quran/${resume.surahId}?ayah=${resume.ayahNum}` : '/quran/1') as never,
          )
        }
      />

      <ShelfCard
        art={TADABBUR_ART}
        kicker="التدبّر"
        kickerIcon="map"
        title="فهارس التدبّر"
        meta="المتشابهات · الأدعية · الأنبياء"
        onPress={() => router.push('/tadabbur' as never)}
      />

      {listening ? (
        <ShelfCard
          art={artFor(listening.item.slug)}
          kicker="أكمل السماع"
          kickerIcon="headphones"
          title={listening.item.title}
          meta={
            (listening.item.sheikh ? `${listening.item.sheikh} · ` : '')
            + leftLabel(listening.duration - listening.position)
          }
          progress={listening.duration > 0 ? listening.position / listening.duration : 0}
          play="play"
          onPress={() => player.play(listening.item, undefined, listening.position)}
        />
      ) : null}
    </ScrollView>
  )
}

/** One picture card on the shelf. */
function ShelfCard({
  art, kicker, kickerIcon, title, meta, badge, play, progress, onPress,
}: {
  art: ImageSourcePropType
  kicker: string
  kickerIcon: IconName
  title: string
  meta: string
  badge?: string
  play?: 'play' | 'pause'
  progress?: number
  onPress: () => void
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      <View style={[s.card, { backgroundColor: alpha(colors.bgFrom, 0.78) }]}>
        <View style={s.artBox}>
          {/* Pixel sizes: on Android a filled image showed a zoomed slice. */}
          <Image source={art} style={s.art} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', alpha('#000000', 0.55)]}
            locations={[0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          {badge ? (
            <View style={[s.badge, { backgroundColor: alpha('#000000', 0.45) }]}>
              <Text style={[s.badgeText, { color: colors.error }]}>{badge}</Text>
            </View>
          ) : null}
          {play ? (
            <View style={[s.playDisc, { backgroundColor: colors.primary }]}>
              <Icon name={play} size={13} color={colors.textOnPrimary} />
            </View>
          ) : null}
          {progress != null ? (
            <View style={[s.track, { backgroundColor: alpha('#FFFFFF', 0.25) }]}>
              <View style={[s.fill, { width: `${Math.min(100, progress * 100)}%`, backgroundColor: colors.primary }]} />
            </View>
          ) : null}
        </View>

        <View style={s.body}>
          <View style={s.kickerRow}>
            <Icon name={kickerIcon} size={12} color={colors.secondary} />
            <Text style={[s.kicker, { color: colors.secondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{kicker}</Text>
          </View>
          <Text style={[s.title, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
          <Text style={[s.meta, { color: colors.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{meta}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  // Runs to the sheet's edges, so a card can be seen sliding in from beyond them.
  scroll: {},
  row: { paddingHorizontal: 12, gap: 8 },

  card: { width: CARD_W, borderRadius: 18, overflow: 'hidden' },
  artBox: { width: CARD_W, height: ART_H },
  art: { width: CARD_W, height: ART_H },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeText: { fontSize: 10, fontWeight: '800' },
  playDisc: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },

  body: { paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, gap: 1 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kicker: { fontSize: 10, fontWeight: '700', textAlign: 'left', flexShrink: 1 },
  title: { fontSize: 13, fontWeight: '800', textAlign: 'left' },
  meta: { fontSize: 10, textAlign: 'left' },
})
