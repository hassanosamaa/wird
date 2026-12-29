import React, { createContext, useContext } from 'react'
import {
  FlatList,
  Dimensions, Image, Platform, StyleSheet, Text, View,
  type FlatListProps, type ImageSourcePropType, type StyleProp, type ViewStyle,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { COVER_BLUR, COVER_FOG, PlaylistPage } from '@/components/Playlist'
import { PressableScale } from '@/components/PressableScale'
import { GiltEdge, useGiltInk } from '@/components/GoldFrame'
import { Icon } from '@/components/Icons'
import { FogScope, GlassScope, HeaderButtonToneContext, Screen, ScreenHeader, useFogPalette } from '@/components/ui'
import { FOG_GOLD } from '@/components/ui/FogScope'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { glassSurface } from '@/theme/glass'

/**
 * The cover-page look the memorization pages started: a picture across the
 * top with the title over it, the same picture blurred behind the whole
 * page, and the rows as glass cards over it. Shared so the reading pages —
 * the hadith, the Names, the reader's book — wear it the same way.
 */

/** The library picture the reading pages wear. */
export const READING_COVER = require('../../assets/reading.jpg')

/* ─────────────────────────────── backdrop ─────────────────────────────── */

/**
 * The cover picture, blurred and dimmed, behind the whole page — so glass
 * cards have something to show through. Solid at the top where the cover's
 * own fade ends, then opening up. Pass as a Screen `backdrop`.
 */
const SCREEN = Dimensions.get('screen')


export function CoverBackdrop({ cover }: { cover: ImageSourcePropType }) {
  const { colors, isDark } = useTokens()
  // The light theme's cover page is the plain cream page; the fog is the dark theme's.
  if (!isDark) return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bgFrom }]} pointerEvents="none" />
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Sized to the whole screen in numbers: on Android a picture set to
          fill keeps its own proportions, and a wide one stopped part-way
          down, leaving the bottom of a short page bare black. */}
      <Image
        source={cover}
        style={{ position: 'absolute', top: 0, left: 0, width: SCREEN.width, height: SCREEN.height }}
        resizeMode="cover"
        blurRadius={COVER_BLUR}
      />
      {/* A black fog: the picture shows through it everywhere. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: COVER_FOG }]} />
    </View>
  )
}

/**
 * A page's Screen in the cover look, for a PlaylistPage laid on it by hand:
 * the cover blurred under the fog behind everything, cards turned to glass,
 * and words laid straight on the fog turned white. Give the PlaylistPage
 * inside `fog` and a `fadeTail`.
 */
export function FogScreen({
  cover, backdrop, children,
}: { cover: ImageSourcePropType; backdrop?: React.ReactNode; children: React.ReactNode }) {
  const fogP = useFogPalette()
  return (
    <GlassScope.Provider value>
      <FogScope.Provider value={fogP.dark}>
        <HeaderButtonToneContext.Provider value={fogP.FOG_BUTTONS}>
          <Screen pattern={false} safeTop={false} backdrop={backdrop ?? <CoverBackdrop cover={cover} />}>
            {children}
          </Screen>
        </HeaderButtonToneContext.Provider>
      </FogScope.Provider>
    </GlassScope.Provider>
  )
}

/* ─────────────────────────────── glass ─────────────────────────────── */

/** A card's glass: a see-through fill, a pale edge, and a shine along the top. */
export function useGlass(tint?: string) {
  const { colors, isDark } = useTokens()
  const g = glassSurface(colors, isDark)
  return {
    fill: tint
      ? alpha(tint, isDark ? 0.16 : 0.18)
      : isDark ? alpha(colors.bgFrom, 0.5) : g.background,
    border: tint
      ? alpha(tint, 0.45)
      : isDark ? alpha('#FFFFFF', 0.12) : g.border,
    shine: isDark ? alpha('#FFFFFF', 0.07) : g.highlight,
  }
}

export function GlassLayers({ fill, shine, r }: { fill: string; shine: string; r: number }) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fill, borderRadius: r }]} />
      <LinearGradient
        colors={[shine, 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[StyleSheet.absoluteFill, { height: 48, borderRadius: r }]}
        pointerEvents="none"
      />
    </>
  )
}

/* ─────────────────────────────── gilt ─────────────────────────────── */

/**
 * How much gold a page wears. `rows`: a gilt edge on the row the reader is at. `full`: that,
 * and the cover ending on a gold line, its buttons ringed in gold, and the
 * rows' titles in the book hand.
 */
export type Gilt = 'rows' | 'full'
const GiltContext = createContext<Gilt | null>(null)
export const useGilt = () => useContext(GiltContext)

/** The cover's round buttons, ringed in gold. */
const GOLD_BUTTONS = { bg: alpha('#000000', 0.4), fg: FOG_GOLD.light, border: FOG_GOLD.mid }

/** The fine gold line a cover ends on, fading out at both ends. */
function GoldRule() {
  return <LinearGradient colors={['transparent', FOG_GOLD.mid, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.rule} pointerEvents="none" />
}

/* ─────────────────────────────── a row ─────────────────────────────── */

/**
 * One row as a glass card: a tile, a title, a quiet line under it, and
 * something at the far end. `locked` fades it back and takes the tap away.
 */
export function GlassRow({
  title, subtitle, leading, trailing, onPress, active = false, locked = false,
  titleLines, subtitleLines, progress,
}: {
  title: string
  subtitle?: string
  leading?: React.ReactNode
  trailing?: React.ReactNode
  onPress?: () => void
  active?: boolean
  locked?: boolean
  titleLines?: number
  subtitleLines?: number
  /** How much of it is behind the reader, 0 to 1: a line under the words. */
  progress?: number
}) {
  const { colors, radius, typography } = useTokens()
  const gilt = useGilt()
  const glass = useGlass(active ? colors.primary : undefined)
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const card = (
    <View
      style={[
        s.card,
        { borderRadius: radius.xl, borderColor: glass.border, borderWidth: gilt && active ? 0 : hair },
        locked && s.locked,
      ]}
    >
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      {gilt && active ? <GiltEdge radius={radius.xl} /> : null}
      {leading}
      <View style={s.body}>
        <Text
          style={[
            s.title,
            { color: colors.textPrimary },
            gilt === 'full' && [s.giltTitle, { fontFamily: typography.arabicBookBold, fontSize: typography.subtitle }],
          ]}
          numberOfLines={titleLines}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[s.sub, { color: colors.textSecondary }]} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
        {progress != null ? (
          <View style={[s.track, { borderRadius: radius.full, backgroundColor: alpha(colors.textPrimary, 0.16) }]}>
            <View
              style={{ height: '100%', width: `${Math.max(0, Math.min(1, progress)) * 100}%`, borderRadius: radius.full, backgroundColor: colors.primary }}
            />
          </View>
        ) : null}
      </View>
      {trailing}
    </View>
  )

  if (!onPress || locked) return card
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985}>
      {card}
    </PressableScale>
  )
}

/** The round number at a row's start: lit for today, a lock while closed. */
export function GlassNum({
  value, today = false, locked = false,
}: { value: string; today?: boolean; locked?: boolean }) {
  const { colors } = useTokens()
  const gilt = useGilt()
  const ink = useGiltInk()
  return (
    <View
      style={[
        s.num,
        {
          backgroundColor: today
            ? colors.primary
            : alpha(colors.primary, locked ? 0.06 : 0.14),
        },
        gilt && { borderWidth: 1, borderColor: today ? ink.lit : ink.rim },
      ]}
    >
      {locked ? (
        <Icon name="lock" size={14} color={colors.textSecondary} />
      ) : (
        <Text style={[s.numTxt, { color: today ? colors.textOnPrimary : colors.primary }]}>
          {value}
        </Text>
      )}
    </View>
  )
}

/* ─────────────────────────────── the page ─────────────────────────────── */

type CoverListPageProps<T> = Omit<FlatListProps<T>, 'onScroll'> & {
  /** The list itself, to scroll it from outside. */
  listRef?: React.Ref<FlatList<T>>
  cover: ImageSourcePropType
  title: string
  meta: string
  /** A line in small print under the meta (see PlaylistPage). */
  note?: string
  /** The actions floating at the top beside back. */
  right?: React.ReactNode
  /** The page's gold, if it wears any (see Gilt). */
  gilt?: Gilt
  /** Controls pinned under the cover (see PlaylistPage). */
  pinned?: React.ReactNode
  /** The list's scroll position, as it moves. */
  onScrollY?: (y: number) => void
  contentContainerStyle?: StyleProp<ViewStyle>
  /** A playing video in the cover's place (see PlaylistPage). */
  heroMedia?: React.ReactNode
}

/**
 * A list page in the cover look: the picture pinned at the top with the
 * title over it, back and `right` floating above, the picture blurred
 * behind the rows. Rows are best as `GlassRow`s.
 */
export function CoverListPage<T>({
  cover, title, meta, note, right, gilt, pinned, heroMedia, contentContainerStyle, ...list
}: CoverListPageProps<T>) {
  const insets = useSafeAreaInsets()
  const fogP = useFogPalette()
  return (
    <GiltContext.Provider value={gilt ?? null}>
    <FogScope.Provider value={fogP.dark}>
    <HeaderButtonToneContext.Provider value={gilt === 'full' ? GOLD_BUTTONS : fogP.FOG_BUTTONS}>
    <Screen pattern={false} safeTop={false} backdrop={<CoverBackdrop cover={cover} />}>
      <PlaylistPage
        ListHeaderComponent={<View style={s.gap} />}
        {...(list as FlatListProps<T>)}
        cover={cover}
        title={title}
        meta={meta}
        note={note}
        fadeTail={56}
        fog
        pinned={gilt === 'full' ? <><GoldRule />{pinned}</> : pinned}
        heroMedia={heroMedia}
        contentContainerStyle={[s.list, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
      />
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" right={right} />
    </Screen>
    </HeaderButtonToneContext.Provider>
    </FogScope.Provider>
    </GiltContext.Provider>
  )
}

/**
 * A page of sections — settings, stats, the wird builder — in the same cover
 * look as the reading lists: the picture and title pinned at the top, the
 * page scrolling over its blur, and every card on it turned to glass.
 */
export function CoverScrollPage({
  cover = READING_COVER, title, meta, right, pinned, gilt, children,
}: {
  cover?: ImageSourcePropType
  title: string
  meta: string
  right?: React.ReactNode
  /** Stays under the cover while the page scrolls (steps, tabs). */
  pinned?: React.ReactNode
  gilt?: Gilt
  children: React.ReactNode
}) {
  return (
    <GlassScope.Provider value>
      <CoverListPage
        cover={cover}
        title={title}
        meta={meta}
        right={right}
        pinned={pinned}
        gilt={gilt}
        data={PAGE}
        keyExtractor={pageKey}
        renderItem={() => <View>{children}</View>}
        // The one cell is the whole page: redraw it whenever the page does.
        extraData={children}
      />
    </GlassScope.Provider>
  )
}

const PAGE = [0]
const pageKey = () => 'page'

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, paddingTop: 8 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  gap: { height: 12 },
  rule: { height: 1 },

  card: {
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  locked: { opacity: 0.55 },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 15.5, fontWeight: '700', lineHeight: 24, textAlign: 'left', writingDirection: 'rtl' },
  // The face is bold in itself; asking for more would have the phone thicken it.
  giltTitle: { fontWeight: 'normal', lineHeight: 30 },
  track: { height: 4, marginTop: 4, overflow: 'hidden' },
  sub: { fontSize: 12.5, lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
  num: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontSize: 14, fontWeight: '800' },
})
