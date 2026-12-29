import React, { useRef, useState } from 'react'
import {
  Animated, Dimensions, FlatList, Image, type FlatListProps, type ImageSourcePropType,
  StyleSheet, Text, View, useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Defs, Image as SvgImage, LinearGradient as SvgGradient, Mask, Rect, Stop } from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { ON_FOG, useFogScope } from '@/components/ui/FogScope'

/** The picture every list of recitations wears, on its cover and on each row. */
export const PLAYLIST_COVER = require('../../assets/bgSounds/2Sound.jpg')

/**
 * The cover's colours bleeding down behind the top of a list page, the way a
 * music app tints a playlist by its artwork. Pass as a Screen `backdrop`.
 */
/** The shade at the foot of a cover picture: clear, then dark enough for a white title. */
const HERO_SHADE = ['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)'] as const

/**
 * On a fog page the cover does not end: its picture turns see-through down
 * its lower part, by a soft curve, until only the page behind it shows —
 * the same blurred picture under the fog the bar and the rows sit on — so
 * there is no line where the cover stops. Masked in SVG, the one way to fade
 * a picture itself without a native mask.
 */
const MELT_STOPS: [number, number][] = [[0, 1], [0.42, 1], [0.56, 0.9], [0.68, 0.68], [0.79, 0.42], [0.89, 0.18], [0.96, 0.05], [1, 0]]

function MeltingCover({ cover, width, height }: { cover: ImageSourcePropType; width: number; height: number }) {
  // Its own ids: two pages in the stack draw this at once.
  const id = useRef(`melt${Math.random().toString(36).slice(2, 9)}`).current
  return (
    <Svg width={width} height={height}>
      <Defs>
        <SvgGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          {MELT_STOPS.map(([o, a]) => <Stop key={o} offset={o} stopColor="#FFFFFF" stopOpacity={a} />)}
        </SvgGradient>
        <Mask id={`${id}m`} x="0" y="0" width={width} height={height} maskUnits="userSpaceOnUse">
          <Rect x="0" y="0" width={width} height={height} fill={`url(#${id}g)`} />
        </Mask>
      </Defs>
      <SvgImage href={cover} x="0" y="0" width={width} height={height} preserveAspectRatio="xMidYMid slice" mask={`url(#${id}m)`} />
    </Svg>
  )
}

/** The page's backdrop seen through a band that slides: the blur held still behind it. */
function BackdropWindow({ cover, y, counter }: { cover: ImageSourcePropType; y: number; counter: ReturnType<typeof Animated.multiply> }) {
  const win = useWindowDimensions()
  const { colors, isDark } = useTokens()
  // In the light theme the page behind is plain cream, and so is its window.
  if (!isDark) return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bgFrom }]} />
  return (
    <>
      <Animated.Image
        source={cover}
        blurRadius={COVER_BLUR}
        resizeMode="cover"
        style={{ position: 'absolute', top: -y, left: 0, width: win.width, height: Dimensions.get('screen').height, transform: [{ translateY: counter }] }}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COVER_FOG }]} />
    </>
  )
}

/**
 * The black fog over a cover page's blurred picture, in both themes: the
 * picture shows through it all the way up, never a white or black page.
 */
export const COVER_FOG = 'rgba(10,8,6,0.5)'
export const COVER_BLUR = 28

export function PlaylistBackdrop({ cover = PLAYLIST_COVER }: { cover?: ImageSourcePropType }) {
  const { colors } = useTokens()
  return (
    <View style={s.backdrop} pointerEvents="none">
      <Image source={cover} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={30} />
      <LinearGradient
        colors={[alpha(colors.bgFrom, 0.35), alpha(colors.bgFrom, 0.75), colors.bgFrom]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

interface HeaderProps {
  title: string
  meta: string
  /** Whether a track from this list is the one playing now. */
  playing?: boolean
  /** Without it the page is a list to browse, not one to play, and no play button shows. */
  onPlay?: () => void
  /** The picture on the cover; the 2Sound art unless given. */
  cover?: ImageSourcePropType
  /**
   * The cover across the whole width of the phone, with the title and the
   * line under it written over its bottom corner, instead of a square
   * centred above them. Assumes the list around it is padded 16 a side.
   */
  hero?: boolean
  /** Anything that belongs under the title, such as a search box. */
  children?: React.ReactNode
  /** Small round buttons beside the play button: shuffle, save, delete. */
  actions?: { icon: IconName; label: string; onPress: () => void; on?: boolean; tint?: string }[]
}

/** The top of a playlist: the cover, the name, a line about it, and the big play button. */
export function PlaylistHeader({ title, meta, playing = false, onPlay, cover = PLAYLIST_COVER, hero = true, children, actions = [] }: HeaderProps) {
  const { colors, radius, typography, shadows } = useTokens()
  const win = useWindowDimensions()
  const heroH = Math.round(win.width * 0.78)
  const titleText = (
    <>
      <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.title * 1.15 }]}>
        {title}
      </Text>
      <Text style={[s.meta, { color: colors.textSecondary }]}>{meta}</Text>
    </>
  )
  return (
    <View style={[s.header, hero && s.heroHeader]}>
      {hero ? (
        <View style={[s.hero, { width: win.width, height: heroH }]}>
          {/* Pixel sizes, not fill: on Android a filled image here showed a zoomed slice. */}
          <Image source={cover} style={{ width: win.width, height: heroH }} resizeMode="cover" />
          <LinearGradient
            // No fog over the picture: only a thin shade at its foot, so the white title reads.
            colors={HERO_SHADE}
            locations={[0.55, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={s.heroText}>
            <Text style={[s.title, s.onPicture, { fontSize: typography.title * 1.15 }]}>{title}</Text>
            <Text style={[s.meta, s.onPictureMeta]}>{meta}</Text>
          </View>
        </View>
      ) : (
        <>
          <View style={[s.cover, { borderRadius: radius.lg, ...shadows.lg }]}>
            <Image source={cover} style={s.coverImg} resizeMode="cover" />
          </View>
          {titleText}
        </>
      )}

      <PlaylistControls playing={playing} onPlay={onPlay} actions={actions}>{children}</PlaylistControls>
    </View>
  )
}

type ControlsProps = Pick<HeaderProps, 'playing' | 'onPlay' | 'actions' | 'children'>

/**
 * What sits under a playlist's title: the small buttons, the big play button,
 * and anything else passed in, such as a search box. On its own it is the
 * list header of a PlaylistPage, whose cover and title stay pinned above.
 */
export function PlaylistControls({ playing = false, onPlay, actions = [], children }: ControlsProps) {
  const { colors, shadows } = useTokens()
  const fog = useFogScope()
  return (
    <View style={s.controls}>
      {actions.length > 0 || onPlay ? (
      <View style={s.actions}>
        <View style={s.actionGroup}>
          {actions.map((a) => (
            <PressableScale key={a.label} onPress={a.onPress} haptic="Light" scaleTo={0.88} accessibilityLabel={a.label}>
              <View style={s.actionBtn}>
                <Icon
                  name={a.icon}
                  size={22}
                  color={a.tint ?? (a.on ? colors.primary : fog ? ON_FOG.muted : colors.textSecondary)}
                />
              </View>
            </PressableScale>
          ))}
        </View>
        {onPlay ? (
        <PressableScale onPress={onPlay} haptic="Medium" scaleTo={0.92} accessibilityLabel={playing ? 'إيقاف مؤقت' : 'تشغيل'}>
          <View style={[s.bigPlay, { backgroundColor: colors.primary, ...shadows.primary }]}>
            <Icon name={playing ? 'pause' : 'play'} size={26} color={colors.textOnPrimary} />
          </View>
        </PressableScale>
        ) : null}
      </View>
      ) : null}
      {children}
    </View>
  )
}

type PageProps<T> = Omit<FlatListProps<T>, 'onScroll'> & {
  cover?: ImageSourcePropType
  title: string
  meta: string
  /** A line in small print under the meta — where the page's matter comes from. */
  note?: string
  /** The cover's height as a share of the phone's width; 0.78 unless given. */
  heroRatio?: number
  /** Told the list's scroll position as it moves. */
  onScrollY?: (y: number) => void
  /** The list itself, for a page that scrolls to something on its own. */
  listRef?: React.Ref<FlatList<T>>
  /**
   * A soft fade hanging below the cover, from the page colour to clear, so
   * the picture melts into whatever is under it instead of ending on a line.
   * For pages with a picture or tint behind the list. Its height in points.
   */
  fadeTail?: number
  /**
   * Controls pinned just under the cover — tabs, a search box. They ride the
   * cover's bottom edge as it slides up and stay in view, the rows scrolling
   * underneath them, instead of scrolling away with the list.
   */
  pinned?: React.ReactNode
  /**
   * Shown in the cover's place — a playing video — instead of the picture
   * and the title over it. It slides with the cover but does not drift.
   */
  heroMedia?: React.ReactNode
  /**
   * On a `fog` page, drawn in place of the cover's picture with the title
   * still over it: a moving one. Given the cover's size; it melts away at its
   * foot by itself.
   */
  heroArt?: (width: number, height: number) => React.ReactNode
  /**
   * The cover pages' look: the blurred picture under a black fog behind the
   * pinned bar and the fade too, instead of the page colour.
   */
  fog?: boolean
  /** Shown in the cover just over the title — a «جديد» to press. */
  heroBadge?: React.ReactNode
  /** One more line on the cover, under the meta — a progress bar. */
  heroFoot?: React.ReactNode
  /** A round button on the cover, across from the title at its end side: play. `HERO_ACTION` wide. */
  heroAction?: React.ReactNode
}

/** How wide a cover's `heroAction` is; the title keeps clear of it. */
export const HERO_ACTION = 58

/** How tall a PlaylistPage's cover is, and so how far its list is padded down. */
export function playlistHeroHeight(width: number, insetTop: number, heroRatio = 0.78) {
  return Math.max(insetTop + 120, Math.round(width * heroRatio))
}

/**
 * A playlist page whose cover stays put.
 *
 * The picture runs the width of the phone from the very top, with the title
 * over its bottom corner, and sits in front of the list rather than in it:
 * scrolling moves the rows up under it while the picture only slides up part
 * of the way — slower than the finger, for a little depth — and stops with
 * the title still showing. The list pads its top by the cover's height so its
 * first row starts just under it. Use on a Screen with safeTop={false}.
 */
export function PlaylistPage<T>({ cover = PLAYLIST_COVER, title, meta, note, heroRatio = 0.78, onScrollY, listRef, fadeTail = 0, pinned, heroMedia, heroArt, fog = false, heroBadge, heroFoot, heroAction, contentContainerStyle, ...list }: PageProps<T>) {
  const { colors, spacing, typography, isDark } = useTokens()
  const lightMelt = fog && !isDark
  const win = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const heroH = playlistHeroHeight(win.width, insets.top, heroRatio)
  // How much of the cover is left once it has slid up: the status bar, the
  // back button floating there, then room for the title and the line under
  // it — so the title never slides up underneath the button.
  const minH = Math.min(heroH, insets.top + (heroFoot ? 176 : 150))
  const travel = heroH - minH

  const scrollY = useRef(new Animated.Value(0)).current
  const slide = scrollY.interpolate({
    inputRange: [0, travel],
    outputRange: [0, -travel],
    extrapolate: 'clamp',
  })
  // The picture moves back down by half of that, so it drifts rather than
  // being dragged; the title rides the bottom edge.
  const drift = scrollY.interpolate({
    inputRange: [0, travel],
    outputRange: [0, travel / 2],
    extrapolate: 'clamp',
  })
  // Pulled down past the top, the picture grows instead of leaving a gap.
  const stretch = scrollY.interpolate({
    inputRange: [-heroH, 0],
    outputRange: [2, 1],
    extrapolateRight: 'clamp',
  })

  // The slide undone, for the blur that must stay still against the backdrop.
  const unslide = Animated.multiply(slide, -1)

  const AnimatedList = Animated.FlatList as unknown as typeof FlatList
  // The pinned bar's height, once laid out: the list starts below it.
  const [pinnedH, setPinnedH] = useState(0)
  const top = heroH + (pinned ? pinnedH : 0)

  return (
    <View style={s.page}>
      <AnimatedList
        {...(list as FlatListProps<T>)}
        ref={listRef}
        contentContainerStyle={[contentContainerStyle, { paddingTop: top }]}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            useNativeDriver: true,
            listener: onScrollY
              ? (e: { nativeEvent: { contentOffset: { y: number } } }) => onScrollY(e.nativeEvent.contentOffset.y)
              : undefined,
          },
        )}
        scrollEventThrottle={16}
      />

      <Animated.View
        style={[s.fixedHero, { height: heroH, transform: [{ translateY: slide }] }]}
      >
        {heroMedia ? (
          <View style={{ width: win.width, height: heroH }}>{heroMedia}</View>
        ) : (
          <>
            {fog ? (
              <>
                {/* Behind the picture, the page itself, so rows sliding up never show through its faded foot. */}
                <BackdropWindow cover={cover} y={0} counter={unslide} />
                {heroArt ? heroArt(win.width, heroH) : <MeltingCover cover={cover} width={win.width} height={heroH} />}
              </>
            ) : (
              <>
                <Animated.View style={{ transform: [{ translateY: drift }, { scale: stretch }] }}>
                  {/* Pixel sizes, not fill: on Android a filled image here showed a zoomed slice. */}
                  <Image source={cover} style={{ width: win.width, height: heroH }} resizeMode="cover" />
                </Animated.View>
                <LinearGradient
                  // No fog over the picture: only a thin shade at its foot, so the white title reads.
                  colors={HERO_SHADE}
                  locations={[0.55, 1]}
                  style={StyleSheet.absoluteFill}
                />
              </>
            )}
            <View style={[s.heroText, heroAction ? { paddingEnd: HERO_ACTION + spacing.md } : null]}>
              {heroBadge}
              {/* In the light theme the picture has faded to cream under the title: dark words there. */}
              <Text style={[s.title, lightMelt ? { color: colors.textPrimary } : s.onPicture, { fontSize: typography.title * 1.15 }]}>
                {title}
              </Text>
              <Text style={[s.meta, lightMelt ? { color: colors.textSecondary } : s.onPictureMeta]}>{meta}</Text>
              {note ? (
                <Text
                  style={[s.note, { fontSize: typography.caption - 1 }, lightMelt ? { color: colors.textSecondary } : s.onPictureMeta]}
                  numberOfLines={2}
                >
                  {note}
                </Text>
              ) : null}
              {heroFoot}
            </View>
            {heroAction ? <View style={[s.heroAction, { end: spacing.md }]}>{heroAction}</View> : null}
          </>
        )}
      </Animated.View>

      {/* Pinned controls: on the cover's bottom edge, sliding with it. */}
      {pinned ? (
        <Animated.View
          onLayout={(e) => setPinnedH(Math.round(e.nativeEvent.layout.height))}
          style={[
            s.pinned,
            { top: heroH, backgroundColor: fog ? undefined : colors.bgFrom, transform: [{ translateY: slide }] },
            fog && s.clip,
          ]}
        >
          {fog ? (
            <>
              {/* The same blurred picture as the backdrop, held still as the bar slides, so the bar is a window onto it. */}
              <BackdropWindow cover={cover} y={heroH} counter={unslide} />
            </>
          ) : null}
          {pinned}
        </Animated.View>
      ) : null}

      {/* Rides the cover's bottom edge as it slides, over the rows under it. On a fog page
          the rows simply pass under the bar, so the first one is left clear. */}
      {fadeTail > 0 && !fog ? (
        <Animated.View
          pointerEvents="none"
          style={[
            s.fadeTail,
            { top, height: fadeTail, transform: [{ translateY: slide }] },
          ]}
        >
            <LinearGradient
              colors={[colors.bgFrom, alpha(colors.bgFrom, 0.6), alpha(colors.bgFrom, 0)]}
              locations={[0, 0.4, 1]}
              style={StyleSheet.absoluteFill}
            />
        </Animated.View>
      ) : null}
    </View>
  )
}

interface RowProps {
  title: string
  subtitle?: string
  /** The track loaded in the player. */
  active: boolean
  /** Loaded and sounding. */
  playing: boolean
  onPress: () => void
  /** The icon at the row's end, and what it does. Defaults to nothing. */
  end?: { icon: IconName; label: string; onPress: () => void; tint?: string; soft?: boolean }
  /** The thumbnail; the 2Sound art unless given. */
  cover?: ImageSourcePropType
  /** Lines the title may take before it is cut; one unless given. */
  titleLines?: number
}

/** One track: its picture, its name, who and how long, and one control at the end. */
export function TrackRow({ title, subtitle, active, playing, onPress, end, cover = PLAYLIST_COVER, titleLines }: RowProps) {
  const { colors, radius } = useTokens()
  // On a cover page's fog the words go white, in either theme.
  const fog = useFogScope()
  const ink = fog ? ON_FOG.text : colors.textPrimary
  const quiet = fog ? ON_FOG.muted : colors.textSecondary
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View style={[s.row, active && { backgroundColor: alpha(colors.primary, 0.08), borderRadius: radius.md }]}>
        <View style={[s.thumb, { borderRadius: radius.sm }]}>
          <Image source={cover} style={s.thumbImg} resizeMode="cover" />
          {active ? (
            <View style={[StyleSheet.absoluteFill, s.thumbShade]}>
              <Icon name={playing ? 'pause' : 'play'} size={20} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        <View style={s.rowText}>
          <Text
            style={[s.rowTitle, { color: active ? colors.primary : ink }]}
            numberOfLines={titleLines}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[s.rowSub, { color: quiet }]}>{subtitle}</Text>
          ) : null}
        </View>
        {end ? (
          <PressableScale onPress={end.onPress} haptic="Light" scaleTo={0.85} accessibilityLabel={end.label}>
            {end.soft ? (
              // A quiet round chip rather than a bare glyph: for actions like
              // delete that should be there without shouting.
              <View style={s.endBtn}>
                <View style={[s.softChip, { backgroundColor: alpha(quiet, 0.16) }]}>
                  <Icon name={end.icon} size={15} color={end.tint ?? quiet} />
                </View>
              </View>
            ) : (
              <View style={s.endBtn}>
                <Icon name={end.icon} size={20} color={end.tint ?? quiet} />
              </View>
            )}
          </PressableScale>
        ) : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 460, overflow: 'hidden' },

  header: { paddingTop: 4, paddingBottom: 10 },
  heroHeader: { paddingTop: 0 },
  controls: { paddingBottom: 10 },
  page: { flex: 1 },
  fixedHero: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', zIndex: 5 },
  fadeTail: { position: 'absolute', left: 0, right: 0, zIndex: 4 },
  clip: { overflow: 'hidden' },
  pinned: { position: 'absolute', left: 0, right: 0, zIndex: 6, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 },
  hero: { marginHorizontal: -16, overflow: 'hidden' },
  heroText: { position: 'absolute', left: 16, right: 16, bottom: 14 },
  heroAction: { position: 'absolute', bottom: 14 },
  cover: { width: 210, height: 210, alignSelf: 'center', overflow: 'hidden', marginBottom: 18 },
  coverImg: { width: 210, height: 210 },
  title: { fontWeight: '800', textAlign: 'left' },
  // The title over the picture: white on the shade, in either theme.
  onPicture: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6,
  },
  onPictureMeta: {
    color: 'rgba(255,255,255,0.88)',
    textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  meta: { fontSize: 13, marginTop: 4, textAlign: 'left' },
  note: { marginTop: 4, opacity: 0.75, lineHeight: 16, textAlign: 'left' },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  actionGroup: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  bigPlay: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, paddingHorizontal: 6 },
  thumb: { width: 52, height: 52, overflow: 'hidden' },
  thumbImg: { width: 52, height: 52 },
  thumbShade: { backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700', textAlign: 'left' },
  rowSub: { fontSize: 12, marginTop: 3, textAlign: 'left' },
  softChip: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  endBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
