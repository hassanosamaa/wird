import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated, Easing, Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import type { PrayerTimings } from '@/api'
import { SURAH_NAMES } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { isLibraryAudio, useLastListen, type LastListen } from '@/store/lastListen'
import { useLibraryContinue, type LibraryPlace } from '@/hooks/useLibraryContinue'
import { useQuranStore } from '@/store/quran'
import { useMemorize } from '@/store/memorize'
import { MEMORIZE_COVER, planTree } from '@/memorizeMap'
import { CAIRO_QURAN_RADIO } from '@/data/liveStations'
import { useRadioRecorder } from '@/services/radioRecorder'
import { showAlert } from '@/components/AppAlert'
import { RecordSheet } from '@/components/RecordSheet'
import { isHabibSlug } from '@/habibAudio'
import { JOURNEY_COUNT, JOURNEY_TITLE } from '@/journey/sections'
import { JOURNEY_ART } from '@/libraryArt'
import { artFor } from '@/soundArt'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, darkTheme } from '@/theme/tokens'
import { LIGHT_GLASS } from '@/theme/glass'

const RADIO_ART = require('../../assets/bgSounds/RadioBg.jpg')
const READING_ART = require('../../assets/reading.jpg')
const MUSHAF_ART = require('../../assets/bgSounds/quranMiniCard.jpg')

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
 * sideways: إذاعة القرآن الكريم من القاهرة live, «رحلتي إلى الله», what was
 * read, heard or watched last in the library, the place the mushaf reading
 * stopped, the surah being memorized, and the last recitation listened to.
 */
// `timings` is still accepted, so the home page need not change, though
// the radio no longer follows the prayer times.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function HomeShelf({ timings }: { timings?: PrayerTimings }) {
  const router = useRouter()
  const player = usePlayer()
  const { colors } = useTokens()
  const { lastRead, bookmarks } = useQuranStore()
  const lastListen = useLastListen((s) => s.entry)
  const library = useLibraryContinue()
  // What is playing keeps its card, with a pause on it: gone at a tap, it looked lost.
  const isOn = (l: LastListen) => l.item.slug === player.current?.slug && player.playing
  const listen = (l: LastListen) =>
    (l.item.slug === player.current?.slug ? player.toggle() : player.play(l.item, undefined, l.position))

  // ── The surah being memorized, and its next section not yet marked ──
  const memPlan = useMemorize((s) => s.plan)
  const memorized = useMemorize((s) => s.memorized)
  const memSections = useMemo(
    () => (memPlan ? planTree(memPlan, 0, 0).flatMap((b) => b.nodes.map((n) => n.section)) : []),
    [memPlan],
  )
  const memNext = memSections.find((sec) => !memorized[sec.id])
  const memDone = memSections.filter((sec) => memorized[sec.id]).length

  // ── The station: Cairo's Quran radio, live ────────────────────────
  const radio = CAIRO_QURAN_RADIO
  const radioOn = player.current?.slug === radio.slug && player.playing

  // ── Recording it, to hear later without a connection ──────────────
  const rec = useRadioRecorder()
  const recording = rec.startedAt != null
  const [picking, setPicking] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [recording])
  const elapsed = recording ? Math.floor((Date.now() - (rec.startedAt as number)) / 1000) : 0
  const mmss = (sec: number) => {
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    const ss = toArabicNum(String(sec % 60).padStart(2, '0'))
    return h > 0
      ? `${toArabicNum(h)}:${toArabicNum(String(m).padStart(2, '0'))}:${ss}`
      : `${toArabicNum(String(m).padStart(2, '0'))}:${ss}`
  }
  // A set length counts down to its end, with the hour it ends; "until I
  // stop it" counts up, since it has no end to count to.
  const total = recording && rec.until ? Math.round((rec.until - (rec.startedAt as number)) / 1000) : 0
  const left = total ? Math.max(0, total - elapsed) : 0
  const endsAt = rec.until ? new Date(rec.until) : null
  const endClock = endsAt
    ? `${toArabicNum(endsAt.getHours() % 12 === 0 ? 12 : endsAt.getHours() % 12)}:${toArabicNum(String(endsAt.getMinutes()).padStart(2, '0'))}`
    : ''
  const recMeta = !recording
    ? 'من القاهرة · على الهوا'
    : total
      ? `باقي ${mmss(left)} · يخلص ${endClock}`
      : `بيسجّل ${mmss(elapsed)}`

  const onRecord = () => {
    if (recording) {
      // Asked first: one stray tap should not end an hour's recording.
      showAlert('تريد إيقاف التسجيل؟', 'اللي اتسجّل لحد دلوقتي هيتحفظ في «التحميلات».', [
        { text: 'كمّل التسجيل', style: 'cancel' },
        {
          text: 'إيقاف التسجيل',
          style: 'destructive',
          onPress: () => {
            void rec.stop().then((title) => {
              showAlert(
                title ? 'اتسجّلت' : 'مفيش تسجيل',
                title
                  ? 'هتلاقيها في «التحميلات» وتشتغل من غير نت.'
                  : 'التسجيل كان قصير أوي أو النت فصل. جرّب تاني.',
              )
            })
          },
        },
      ])
      return
    }
    setPicking(true)
  }

  // ── The reading: a flag put down outranks where the page was left ──
  const flagged = bookmarks[0]
  const resume = flagged
    ? { surahId: flagged.surahId, ayahNum: flagged.ayahNum, name: flagged.surahName }
    : lastRead
      ? { surahId: lastRead.surahId, ayahNum: lastRead.ayahNum, name: lastRead.surahName }
      : null

  // ── The listening: not an episode of «الحبيب… كأنك تراه», whose own card
  // above the shelf says where it stopped, nor the library's recordings,
  // which have theirs among its cards ──
  const listening = lastListen && !isHabibSlug(lastListen.item.slug) && !isLibraryAudio(lastListen.item) ? lastListen : null

  // Begun again from its start when a card comes or goes: on Android, right to
  // left, the row could be left standing past its own cards, looking empty.
  const row = [...library.map((p) => p.key).sort(), memPlan ? 'memorize' : '', listening ? 'listening' : ''].join('|')

  return (
    <>
    <ScrollView
      key={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled
      style={s.scroll}
      contentContainerStyle={s.row}
    >
      <ShelfCard
        art={RADIO_ART}
        kicker="الإذاعة"
        kickerIcon="radio"
        title="القرآن الكريم"
        meta={recMeta}
        badge={recording ? '● تسجيل' : '● مباشر'}
        progress={total ? Math.min(1, elapsed / total) : undefined}
        progressColor={recording ? colors.error : undefined}
        play={radioOn ? 'pause' : 'play'}
        action={{ icon: 'mic', onPress: onRecord, active: recording }}
        onPress={() => (player.current?.slug === radio.slug ? player.toggle() : player.play(radio))}
      />

      {/* «رحلتي إلى الله»: the way into its journeys. */}
      <ShelfCard
        art={JOURNEY_ART}
        kicker="خطوة بخطوة"
        kickerIcon="map"
        title={JOURNEY_TITLE}
        meta={`${toArabicNum(JOURNEY_COUNT)} رحلة، ابدأ من اللي محتاجه`}
        onPress={() => router.push('/journey' as never)}
      />

      {/* The library: what was read, heard or watched in it last, the latest first. */}
      {library.length ? library.map((p) => (
        <LibraryCard
          key={p.key}
          place={p}
          playing={p.kind === 'listen' && isOn(p.listen)}
          onPress={() => (p.kind === 'listen'
            ? listen(p.listen)
            : router.push(p.route as never))}
        />
      )) : (
        <ShelfCard
          art={READING_ART}
          kicker="المكتبة"
          kickerIcon="read"
          title="ابدأ القراءة"
          meta="السيرة · الكتب · الأحاديث"
          onPress={() => router.push('/library' as never)}
        />
      )}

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

      {/* The surah being memorized: its next section, on its mind map. */}
      {memPlan ? (
        <ShelfCard
          art={MEMORIZE_COVER}
          kicker="كمّل الحفظ"
          kickerIcon="memorize"
          title={`سورة ${SURAH_NAMES[memPlan.id] ?? toArabicNum(memPlan.id)}`}
          meta={memNext
            ? `${memNext.title} · ${toArabicNum(memDone)}/${toArabicNum(memSections.length)}`
            : 'حفظت السورة كلها'}
          progress={memSections.length ? memDone / memSections.length : undefined}
          onPress={() => router.push('/quran/memorize' as never)}
        />
      ) : null}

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
          play={isOn(listening) ? 'pause' : 'play'}
          onPress={() => listen(listening)}
        />
      ) : null}
    </ScrollView>
    <RecordSheet
      visible={picking}
      onClose={() => setPicking(false)}
      onStart={(m) => { setPicking(false); void rec.start(m) }}
    />
    </>
  )
}

/** One thing left midway in the library: a page to read on, a recording or a video with what is left of it. */
function LibraryCard({ place, playing, onPress }: { place: LibraryPlace; playing: boolean; onPress: () => void }) {
  const card = { art: place.art, title: place.title, onPress }
  if (place.kind === 'read') return <ShelfCard {...card} kicker="كمّل القراءة" kickerIcon="read" meta={place.section} />
  if (place.kind === 'watch') {
    return (
      <ShelfCard
        {...card}
        kicker="كمّل الفرجة"
        kickerIcon="play"
        meta={`السيرة · ${leftLabel(place.duration - place.position)}`}
        progress={place.position / place.duration}
        play="play"
      />
    )
  }
  const { item, position, duration } = place.listen
  return (
    <ShelfCard
      {...card}
      kicker="أكمل السماع"
      kickerIcon="headphones"
      meta={`${item.sheikh ? `${item.sheikh} · ` : ''}${leftLabel(duration - position)}`}
      progress={duration > 0 ? position / duration : 0}
      play={playing ? 'pause' : 'play'}
    />
  )
}

/** Breathes in and out while `on` — the recording mic, so it looks alive. */
function PulseView({ on, children }: { on: boolean; children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (!on) { scale.setValue(1); return }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.25, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [on, scale])
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
}

/** One picture card on the shelf. */
function ShelfCard({
  art, kicker, kickerIcon, title, meta, badge, play, progress, progressColor, action, onPress,
}: {
  art: ImageSourcePropType
  kicker: string
  kickerIcon: IconName
  title: string
  meta: string
  badge?: string
  play?: 'play' | 'pause'
  progress?: number
  /** The progress bar's colour; the accent unless given (red while recording). */
  progressColor?: string
  /** A small round button on the picture's corner (the radio's record). */
  action?: { icon: IconName; onPress: () => void; active?: boolean }
  onPress: () => void
}) {
  const { colors, isDark } = useTokens()
  const accent = isDark ? colors.secondary : colors.primary
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      {/* Dark: the deep card. Light: a cream pane over the picture. */}
      <View
        style={[
          s.card,
          isDark
            ? { backgroundColor: alpha(colors.bgFrom, 0.78) }
            : { backgroundColor: LIGHT_GLASS.frost, borderWidth: 1, borderColor: LIGHT_GLASS.frostEdge },
        ]}
      >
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
              <Text style={[s.badgeText, { color: darkTheme.colors.error }]}>{badge}</Text>
            </View>
          ) : null}
          {play ? (
            <View style={[s.playDisc, { backgroundColor: colors.primary }]}>
              <Icon name={play} size={13} color={colors.textOnPrimary} />
            </View>
          ) : null}
          {action ? (
            <PressableScale onPress={action.onPress} haptic="Medium" scaleTo={0.85} style={s.actionWrap}>
              <PulseView on={!!action.active}>
                <View style={[s.action, { backgroundColor: action.active ? colors.error : alpha('#000000', 0.5), borderColor: alpha('#FFFFFF', 0.6) }]}>
                  <Icon name={action.icon} size={14} color="#FFFFFF" />
                </View>
              </PulseView>
            </PressableScale>
          ) : null}
          {progress != null ? (
            <View style={[s.track, { backgroundColor: alpha('#FFFFFF', 0.25) }]}>
              <View style={[s.fill, { width: `${Math.min(100, progress * 100)}%`, backgroundColor: progressColor ?? colors.primary }]} />
            </View>
          ) : null}
        </View>

        {/* One line each, so every card on the shelf stands the same height whatever its words. */}
        <View style={s.body}>
          <View style={s.kickerRow}>
            <Icon name={kickerIcon} size={12} color={accent} />
            <Text style={[s.kicker, { color: accent }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.8}>{kicker}</Text>
          </View>
          <Text style={[s.title, { color: colors.textPrimary }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
          <Text style={[s.meta, { color: colors.textSecondary }]} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.8}>{meta}</Text>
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
  actionWrap: { position: 'absolute', top: 6, left: 6 },
  action: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },

  body: { paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, gap: 1 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kicker: { fontSize: 10, fontWeight: '700', textAlign: 'left', flexShrink: 1 },
  title: { fontSize: 13, fontWeight: '800', textAlign: 'left' },
  meta: { fontSize: 10, textAlign: 'left' },
})
