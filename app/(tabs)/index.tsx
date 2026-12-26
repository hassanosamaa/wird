import React, { useEffect, useMemo, useRef, useState } from 'react'
import { MedalStrip } from '@/components/MedalStrip'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { getPrayerDay } from '@/api'
import { useApi } from '@/hooks/useApi'
import { showAlert } from '@/components/AppAlert'
import { dailyPlan, pageTitle, refreshDaily, todayKey, useDailyVideo } from '@/dailyVideo'
import { useQuranStore } from '@/store/quran'
import { usePrayerSettings } from '@/store/prayer'
import { useDaily } from '@/store/daily'
import { DailyChecklist } from '@/components/DailyChecklist'
import { PrayerSceneBackground } from '@/components/PrayerScene'
import { PrayerHero } from '@/components/PrayerHero'
import { HomeShelf } from '@/components/HomeShelf'
import { HomeNudge } from '@/components/HomeNudge'
import { SunnahTodayCard } from '@/components/sunan/SunnahTodayCard'
import { openSettingsDrawer } from '@/components/SettingsDrawer'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { EMBER } from '@/components/EmberTheme'
import { Screen, ListRow, Stagger } from '@/components/ui'
import { LinearGradient } from 'expo-linear-gradient'
import { usePlayer } from '@/contexts/PlayerContext'
import { useLastListen } from '@/store/lastListen'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { useTabBar } from '@/store/tabBar'
import { alpha } from '@/theme/tokens'
import { LIGHT_GLASS } from '@/theme/glass'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** "باقي ١٢ دقيقة" / "باقي ساعة و٥ دقائق" — how long is left in a recitation. */
function remainingLabel(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60))
  if (mins < 60) return `باقي ${toArabicNum(mins)} ${mins === 1 ? 'دقيقة' : 'دقائق'}`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0
    ? `باقي ${toArabicNum(h)} ${h === 1 ? 'ساعة' : 'ساعات'}`
    : `باقي ${toArabicNum(h)} س ${toArabicNum(m)} د`
}

/** How far the pinned hero rides up: the height of the date row it hides. */
const HERO_LIFT = 44

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'قيامٌ مبارك'
  if (h < 12) return 'صباح الخير'
  if (h < 17) return 'نهارك طيّب'
  if (h < 20) return 'مساء الخير'
  return 'ليلتك مباركة'
}

/**
 * The front page.
 *
 * Six things, and nothing else: the day's wird, the prayer times, where the
 * reading stopped, the beads, the khatmah and the adhkar. Everything the app
 * can also do — the recitations, the stations, the downloads, the mushaf
 * itself — is a tab, because those are places you go to, while these six are
 * the state of the reader's day and belong in front of them.
 *
 * The wird is first and is the only section with no card around it, because it
 * is what the app is for. The rest answer one question each.
 */
/**
 * The home page wears the dark look in either mode: its photograph, the
 * prayer times over it and the shelf were drawn for night, and in the light
 * mode only the other pages turn to paper.
 */
/** Whether today's video has been brought up since the app was opened. */
let remindedVideo = false

export default function HomeScreen() {
  return (
    <ThemeScope mode="dark">
      <HomeContent />
    </ThemeScope>
  )
}

function HomeContent() {
  const router = useRouter()
  const { colors, typography, isDark } = useTokens()

  const { lastRead, khatmah, bookmarks } = useQuranStore()
  const taskCount = useDaily((s) => s.tasks.length)
  const { city, country, method } = usePrayerSettings()

  const player = usePlayer()
  const lastListen = useLastListen((s) => s.entry)
  // From the home screen widget's «آخر سماع»: carry on where it stopped.
  const { resume: resumeParam } = useLocalSearchParams<{ resume?: string }>()
  const resumed = useRef(false)
  useEffect(() => {
    if (resumeParam !== 'listen' || resumed.current || !lastListen) return
    resumed.current = true
    // Already the track in the player (paused): carry on, not from the saved spot.
    if (player.current?.slug === lastListen.item.slug) {
      if (!player.playing) player.toggle()
    } else {
      player.play(lastListen.item, undefined, lastListen.position)
    }
    // Taken off again, so the next tap on the widget — with the home page
    // still open behind it — plays again instead of finding it already used.
    router.setParams({ resume: undefined })
  }, [resumeParam, lastListen, player, router])
  useEffect(() => {
    if (resumeParam !== 'listen') resumed.current = false
  }, [resumeParam])
  /*
   * Not shown while it is the very thing already playing — the bar at the
   * bottom of the screen is that row, and a second one above it would say
   * the same thing twice.
   */
  const listening =
    lastListen && lastListen.item.slug !== player.current?.slug ? lastListen : null

  const { data: day } = useApi(
    () => getPrayerDay(city, country, method),
    [city, country, method],
  )

  const timings = day?.timings ?? null
  const dailyFile = useDailyVideo((st) => st.file)
  const dailySeen = useDailyVideo((st) => st.seen)
  const dailyToday = useMemo(() => dailyPlan(dailyFile).today, [dailyFile])
  useEffect(() => { void refreshDaily() }, [])

  // Opening the app with today's video not yet watched: say so, once a launch,
  // so it is not forgotten. The button keeps glowing for anyone who says later.
  useEffect(() => {
    if (!dailyToday || dailySeen === todayKey() || remindedVideo) return
    if (!useDailyVideo.persist.hasHydrated()) return
    const t = setTimeout(() => {
      if (remindedVideo || useDailyVideo.getState().seen === todayKey()) return
      remindedVideo = true
      showAlert(
        'فيديو اليوم مستنيك',
        dailyToday.title ? `«${dailyToday.title}» — لسه مشفتوش النهارده.` : 'لسه مشفتش فيديو النهارده.',
        [
          { text: 'بعدين', style: 'cancel' },
          { text: 'شوفه دلوقتي', onPress: () => router.push('/daily-play' as never) },
        ],
      )
    }, 1400)
    return () => clearTimeout(t)
  }, [dailyToday, dailySeen])

  /**
   * Where the mushaf opens.
   *
   * A flag the reader put down themselves outranks the place the page happened
   * to be left at: one was chosen, the other only happened.
   */
  const resume = useMemo(() => {
    const flagged = bookmarks[0]
    if (flagged) {
      return {
        surahId: flagged.surahId,
        ayahNum: flagged.ayahNum,
        surahName: flagged.surahName,
        page: flagged.page,
        fromBookmark: true,
      }
    }
    if (lastRead) {
      return {
        surahId: lastRead.surahId,
        ayahNum: lastRead.ayahNum,
        surahName: lastRead.surahName,
        page: undefined as number | undefined,
        fromBookmark: false,
      }
    }
    return null
  }, [bookmarks, lastRead])

  /*
   * The prayer times stay pinned at the top while the page scrolls under
   * them. As it does, the date fades, the cards ride up into its place and
   * draw in a little, and a dark ground fades in behind them so what passes
   * underneath does not show through the words.
   */
  const scrollY = useRef(new Animated.Value(0)).current
  const [heroH, setHeroH] = useState(300)
  /*
   * The wird's heading pins under the times once it reaches them, and the
   * wird's rows go on scrolling beneath it. Where it sits in the list is
   * measured, and the scroll says when it has got there.
   */

  // The list ends at the top of what floats over its foot — the tab bar,
  // and the player when there is one — and not a long empty stretch after.
  const tabBarH = useTabBar((st) => st.height)
  const footRoom = tabBarH + (player.current ? 118 : 0) + 8

  const wirdHeading = (
    <Heading
      kicker="اليوم"
      title={taskCount ? 'وردك' : 'اعمل وردك'}
      first
      actions={
        <>
          {/* The beads, the adhkar and duas, and the quiz, beside the wird they belong to. */}
          <PressableScale onPress={() => router.push('/tasbih/quick' as never)} haptic="Light" scaleTo={0.9} accessibilityLabel="السبحة">
            <View style={[s.miniBtn, !isDark && s.miniBtnLight]}>
              <Icon name="beads" size={19} color={EMBER.gold} />
            </View>
          </PressableScale>
          {/* «فيديو اليوم»: there once the file has a video, lit until today's is opened. */}
          {dailyToday ? (
            <PressableScale onPress={() => router.push('/daily-play' as never)} haptic="Light" scaleTo={0.9} accessibilityLabel={pageTitle(dailyToday)}>
              <VideoBtn fresh={dailySeen !== todayKey()} />
            </PressableScale>
          ) : null}
        </>
      }
    />
  )

  const lift = scrollY.interpolate({ inputRange: [0, 120], outputRange: [0, -HERO_LIFT], extrapolate: 'clamp' })
  // A long, eased ramp, so the dark comes up gradually rather than switching on.
  const ground = scrollY.interpolate({
    inputRange: [0, 40, 100, 170],
    outputRange: [0, 0.25, 0.7, 1],
    extrapolate: 'clamp',
  })

  return (
    // The app is dark by its own default now — see ThemeProvider — so this
    // screen no longer needs a scope of its own for it.
    <Screen
      pattern={false}
      backdrop={<PrayerSceneBackground timings={timings ?? undefined} />}
    >
      <View style={s.flex}>
        <Animated.ScrollView
          // Grows to the screen's height, so the wird card's ground can run
          // on to the bottom edge however short the list is.
          contentContainerStyle={[s.content, { paddingTop: heroH + 6, flexGrow: 1 }]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
        >
          {/* ── First, what to pick back up: picture cards sliding sideways ── */}
          <Stagger index={1}>
            {/* A clear pane the cards sit in, like a shelf behind them. */}
            <View style={s.shelfPane}>
              {/* No edges: the pane rises out of the picture above and runs
                  straight on into the wird card's colour below, so the
                  three read as one surface deepening down the page. */}
              {/* Dark mode only: in light the picture is left clear, and the
                  glass cards carry their own contrast. */}
              {isDark ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={[alpha(colors.bgFrom, 0), alpha(colors.bgFrom, 0.6), alpha(colors.bgFrom, 0.78)]}
                  locations={[0, 0.3, 1]}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Text style={[s.paneTitle, { color: colors.textPrimary }]}>تابع</Text>
              <HomeShelf timings={timings ?? undefined} />
              {/* One thing to do now: the adhkar whose hour it is, Friday's
                  Kahf, the fast tomorrow — or one good thing when nothing is owed. */}
              <View style={s.nudge}>
                <HomeNudge timings={timings ?? undefined} />
              </View>
              {/* «سنة اليوم»: one sunnah a day, in its hour. */}
              <View style={s.nudge}>
                <SunnahTodayCard day={day ?? null} />
              </View>
            </View>
          </Stagger>

          {/* ── Then the day's wird, on its own ─────────────────────── */}
          <Stagger index={2}>
            {/* The full width of the screen, edge to edge, with its own
                heading inside it at the top. */}
            <View style={s.bleed}>
              <DailyChecklist
                dailyPages={khatmah.dailyPages}
                timings={timings ?? undefined}
                glass
                flush
                title={wirdHeading}
              />
            </View>
          </Stagger>

          {/* The wird card's own ground, carried on under the tab bar and the
              player to the bottom of the screen, so no strip of picture shows
              between the last row and the bar. */}
          <View style={[s.footGround, { minHeight: footRoom, backgroundColor: isDark ? alpha(colors.bgFrom, 0.78) : 'transparent' }]} />
        </Animated.ScrollView>

        {/* ── The pinned prayer times ───────────────────────────────── */}
        <Animated.View
          style={[s.hero, { transform: [{ translateY: lift }] }]}
          onLayout={(e) => setHeroH(Math.round(e.nativeEvent.layout.height))}
          pointerEvents="box-none"
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: ground }]} pointerEvents="none">
            {/* A dark ground behind the pinned times, so nothing scrolling
                under them shows through. */}
            <LinearGradient
              colors={[alpha(colors.bgFrom, 0.97), alpha(colors.bgFrom, 0.97), alpha(colors.bgFrom, 0)]}
              locations={[0, 0.82, 1]}
              style={[StyleSheet.absoluteFill, s.heroGround]}
            />
          </Animated.View>
          <Stagger index={0}>
            <PrayerHero
              day={day ?? null}
              scrollY={scrollY}
              // The settings panel, the one that also slides in from the edge.
              trailing={
                <View style={s.heroBtns}>
                  {/* The medals won, beside the games they come from. */}
                  <MedalStrip />
                  <GamesBtn onPress={() => router.push('/trivia' as never)} />
                  {/* What the reader kept: verses, passages, reciters. */}
                  <RoundBtn icon="favorite" gold onPress={() => router.push('/favorites' as never)} />
                  <RoundBtn icon="settings" onPress={openSettingsDrawer} />
                </View>
              }
            />
          </Stagger>
        </Animated.View>
      </View>
    </Screen>
  )
}

/**
 * A section's head on the home sheet: a small spaced label over a large,
 * light title, with a hairline above it to part it from the one before —
 * set like an editorial page rather than a settings list.
 */
function Heading({
  kicker, title, onMore, moreLabel, first = false, actions,
}: {
  kicker: string
  title: string
  onMore?: () => void
  moreLabel?: string
  first?: boolean
  /** Small round buttons at the far end of the heading. */
  actions?: React.ReactNode
}) {
  const { colors, isDark } = useTokens()
  const line = isDark ? alpha('#FFFFFF', 0.08) : alpha(colors.textPrimary, 0.08)
  return (
    <View style={[s.head, !first && { borderTopColor: line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 18 }]}>
      <View style={s.flex}>
        <Text style={[s.kicker, { color: colors.textSecondary }]}>{kicker}</Text>
        <Text style={[s.headTitle, { color: colors.textPrimary }]}>{title}</Text>
      </View>
      {actions ? <View style={s.headActions}>{actions}</View> : null}
      {onMore ? (
        <PressableScale onPress={onMore} haptic="Light" scaleTo={0.95}>
          <View style={[s.morePill, { borderColor: 'transparent', backgroundColor: line }]}>
            <Text style={[s.moreText, { color: colors.textPrimary }]}>{moreLabel}</Text>
            <Icon name="arrow" size={12} color={colors.textSecondary} />
          </View>
        </PressableScale>
      ) : null}
    </View>
  )
}

/** One of the small round controls beside the greeting. */
/**
 * The way into the games: gold, and every few seconds it wiggles and a gold
 * ring breathes out from it, so the eye finds it without it ever shouting.
 */
function GamesBtn({ onPress }: { onPress: () => void }) {
  const { colors, shadows } = useTokens()
  const wiggle = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const shake = (to: number) => Animated.timing(wiggle, { toValue: to, duration: 90, useNativeDriver: true })
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.sequence([shake(1), shake(-1), shake(1), shake(-1), shake(0)]),
          Animated.sequence([
            Animated.timing(ring, { toValue: 1, duration: 900, useNativeDriver: true }),
            Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ]),
        Animated.delay(2600),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [wiggle, ring])

  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] })
  const scale = wiggle.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.12, 1, 1.12] })

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel="الألعاب">
      <View>
        <Animated.View
          pointerEvents="none"
          style={[
            s.circleBtn,
            s.gamesRing,
            {
              borderColor: EMBER.gold,
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
            },
          ]}
        />
        <View style={[s.circleBtn, { backgroundColor: colors.surface, borderColor: alpha(EMBER.gold, 0.7), ...shadows.sm }]}>
          <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
            <Icon name="games" size={21} color={EMBER.gold} />
          </Animated.View>
        </View>
      </View>
    </PressableScale>
  )
}

/**
 * «فيديو اليوم»: gold and wiggling like the games button, its ring breathing
 * out, every new day until today's video is opened; then grey and still.
 */
function VideoBtn({ fresh }: { fresh: boolean }) {
  const wiggle = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!fresh) { wiggle.setValue(0); ring.setValue(0); return }
    const shake = (to: number) => Animated.timing(wiggle, { toValue: to, duration: 90, useNativeDriver: true })
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.sequence([shake(1), shake(-1), shake(1), shake(-1), shake(0)]),
          Animated.sequence([
            Animated.timing(ring, { toValue: 1, duration: 900, useNativeDriver: true }),
            Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ]),
        Animated.delay(2600),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [fresh, wiggle, ring])

  if (!fresh) {
    return (
      <View style={[s.miniBtn, s.miniBtnSeen]}>
        <Icon name="play" size={17} color={VIDEO_GREY} />
      </View>
    )
  }
  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] })
  const scale = wiggle.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.12, 1, 1.12] })
  return (
    <View>
      <Animated.View
        pointerEvents="none"
        style={[
          s.miniBtn,
          s.gamesRing,
          {
            borderColor: EMBER.gold,
            opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
          },
        ]}
      />
      <View style={[s.miniBtn, s.miniBtnNew]}>
        <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
          <Icon name="play" size={17} color="#2A2116" />
        </Animated.View>
      </View>
    </View>
  )
}

/** The watched video's grey: quiet on the dark hero and the light one alike. */
const VIDEO_GREY = '#9A9A9A'

/** A round button on the hero; `gold` draws it in the games button's gold, its rim too. */
function RoundBtn({ icon, onPress, gold = false }: { icon: IconName; onPress: () => void; gold?: boolean }) {
  const { colors, shadows } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.circleBtn,
          { backgroundColor: colors.surface, borderColor: gold ? alpha(EMBER.gold, 0.7) : colors.border, ...shadows.sm },
        ]}
      >
        <Icon name={icon} size={gold ? 20 : 19} color={gold ? EMBER.gold : undefined} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },

  // Runs up behind the status bar, and a little below the times, where it
  // fades out instead of ending at a line.
  heroGround: { top: -60, bottom: -24 },
  footGround: { flexGrow: 1, marginHorizontal: -14 },


  shelfPane: {
    // Edge to edge, like the wird card under it.
    marginHorizontal: -14,
    // Square: it runs off both sides of the screen, so there are no corners to round.
    paddingTop: 34,
    paddingBottom: 14,
    gap: 8,
  },
  paneTitle: { fontSize: 16, fontWeight: '800', paddingHorizontal: 12, textAlign: 'left' },
  nudge: { paddingHorizontal: 12, marginTop: 10 },
  bleed: { marginHorizontal: -14 },
  hero: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 2, paddingBottom: 10 },
  content: { paddingHorizontal: 14 },

  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },

  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 8 },
  kicker: { fontSize: 11, fontWeight: '600', textAlign: 'left' },
  headTitle: { fontSize: 19, fontWeight: '800', marginTop: 1, textAlign: 'left' },
  morePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  moreText: { fontSize: 12, fontWeight: '600' },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // The beads and the quiz, a matching pair: small dark glass discs with an
  // gold edge, the way both pages look once opened.
  heroBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gamesRing: { position: 'absolute', top: 0, start: 0, backgroundColor: 'transparent', borderWidth: 2 },
  miniBtn: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(20,14,10,0.55)', borderWidth: 1, borderColor: alpha(EMBER.gold, 0.55),
  },
  // In light mode: smoked glass with a pale edge.
  miniBtnNew: { backgroundColor: EMBER.gold, borderColor: '#FFF1C4' },
  miniBtnSeen: { backgroundColor: 'rgba(120,120,120,0.35)', borderColor: 'rgba(160,160,160,0.6)' },
  miniBtnLight: { backgroundColor: LIGHT_GLASS.frostStrong, borderColor: LIGHT_GLASS.frostEdge },
})
