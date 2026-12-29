import React, { useEffect, useRef } from 'react'
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from 'expo-router/tabs'
import { useTokens } from '@/theme/ThemeProvider'
import { useTabBar } from '@/store/tabBar'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { usePlayer } from '@/contexts/PlayerContext'
import { artFor } from '@/soundArt'
import { useReducedMotion } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { Icon, type IconName } from '@/components/Icons'
import { prepareFeed } from '@/feed/ready'

/** The app's mark, on the button over the middle tab that opens «النهارده». */
const LOGO = require('../../assets/logo-mark.png')
/** The mark's button, and the room left between it and the gold disc under it. */
const LOGO_SIZE = 42
const LOGO_GAP = 0
/** How far the middle disc rises out of the bar (its negative top margin). */
const DISC_RISE = 26
const DISC_SIZE = 62
export const BAR_HEIGHT = 64
/**
 * How far the disc's top actually stands above the bar: the tab centres what
 * is left of the disc after its negative margin, so it rises less than
 * DISC_RISE. The logo sits on this line, not on DISC_RISE.
 */
const DISC_TOP = DISC_RISE - (BAR_HEIGHT - (DISC_SIZE - DISC_RISE)) / 2

/** The picture the bar is frosted from when nothing is playing. */
const BAR_ART = require('../../assets/bgSounds/ListenBg.jpg')

interface TabItemProps {
  route: BottomTabBarProps['state']['routes'][number]
  isFocused: boolean
  /** The middle tab, raised out of the bar as a gold disc. */
  center: boolean
  options: BottomTabBarProps['descriptors'][string]['options']
  colors: ReturnType<typeof useTokens>['colors']
  onPress: () => void
}

function TabItem({ route, isFocused, center, options, colors, onPress }: TabItemProps) {
  const isDark = useTokens().isDark
  const scaleAnim = useRef(new Animated.Value(1)).current
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion || center) return
    Animated.spring(scaleAnim, {
      toValue: isFocused ? 1.08 : 1,
      damping: 15,
      stiffness: 200,
      useNativeDriver: true,
    }).start()
  }, [isFocused, center, scaleAnim, reducedMotion])

  const label =
    typeof options.tabBarLabel === 'string'
      ? options.tabBarLabel
      : options.title ?? route.name
  const color = isFocused ? colors.iconActive : colors.iconInactive

  if (center) {
    return (
      <Pressable
        onPress={onPress}
        style={s.tab}
        accessibilityRole="button"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
      >
        <View
          style={[
            s.disc,
            {
              borderColor: alpha('#FFFFFF', isFocused ? 0.55 : isDark ? 0.25 : 0.7),
              shadowColor: colors.primary,
            },
          ]}
        >
          <LinearGradient
            colors={[colors.primaryLight ?? colors.primary, colors.primary]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* The icon in the ink that sits on gold. */}
          {options.tabBarIcon?.({ focused: false, color: colors.textOnPrimary, size: 26 })}
        </View>
      </Pressable>
    )
  }

  return (
    <Pressable
      onPress={onPress}
      style={s.tab}
      accessibilityRole="button"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
    >
      <Animated.View style={[s.tabInner, { transform: [{ scale: scaleAnim }] }]}>
        {options.tabBarIcon?.({ focused: isFocused, color, size: 22 })}
        <Text
          style={[s.label, { color: isFocused ? colors.primary : isDark ? alpha('#FFFFFF', 0.6) : alpha(colors.textPrimary, 0.62) }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  )
}

/**
 * The tab bar: a floating pane of the same frosted glass as the player card
 * — the picture of what is playing, blurred, under a dark veil, with a light
 * edge — and the middle tab lifted out of it as a gold disc.
 *
 * SDK 58 hands a custom bar `navigateToTab(routeKey)` to move with and an
 * `emitter` to announce the press on. Going through both is what keeps a
 * screen's own `tabPress` listener working — the one that scrolls a list
 * back to the top when its tab is tapped again, and that can call
 * `preventDefault()` to stop the move.
 */
export function GlassTabBar({
  state, descriptors, emitter, navigateToTab, keepHeight = false,
}: BottomTabBarProps & {
  /** Hand back the height that was there before, on the way out, instead of zero. */
  keepHeight?: boolean
}) {
  const { colors, shadows, isDark } = useTokens()
  const insets = useSafeAreaInsets()
  const lowEnd = useLowEndDevice()
  const current = usePlayer().current

  const BOTTOM_PAD = Math.max(insets.bottom, 8)
  // The logo over the disc is counted in, so the player card and the
  // pages' bottom padding clear it rather than sit over it.
  const TOTAL_HEIGHT = BAR_HEIGHT + BOTTOM_PAD + 6 + DISC_TOP + LOGO_GAP + LOGO_SIZE
  const router = useRouter()

  /**
   * Tells whatever stacks on top how tall this is.
   *
   * Reset to zero on the way out, so a screen with no tab bar does not
   * leave the player floating where the bar used to be.
   */
  const reportHeight = useTabBar((st) => st.setHeight)
  useEffect(() => {
    const before = useTabBar.getState().height
    reportHeight(TOTAL_HEIGHT)
    return () => reportHeight(keepHeight ? before : 0)
  }, [TOTAL_HEIGHT, reportHeight, keepHeight])

  // «النهارده» is drawn ahead, once the app has settled, so the mark opens it at once.
  useEffect(() => {
    const t = setTimeout(() => { void prepareFeed() }, 2500)
    return () => clearTimeout(t)
  }, [])

  const centerIndex = Math.floor(state.routes.length / 2)
  const art = current ? artFor(current.slug) : BAR_ART

  return (
    // Floats over the page rather than taking a strip of its own, so the
    // screen runs on underneath it as it does in the picture it is modelled on.
    <View style={[s.wrapper, { paddingBottom: BOTTOM_PAD }]} pointerEvents="box-none">
      {/* «النهارده» — the day's feed — opened from the app's mark, set over
          the middle tab. Laid out in the wrapper rather than inside the disc,
          so the whole of it is inside something that takes touches. */}
      <View style={s.logoRow} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
            router.push('/feed' as never)
          }}
          accessibilityRole="button"
          accessibilityLabel="النهارده: بوستات اليوم"
          hitSlop={6}
        >
          <View style={[s.logo, { backgroundColor: colors.surfaceSolid, borderColor: colors.borderControl, ...shadows.md }]}>
            <Image source={LOGO} style={s.logoImg} resizeMode="cover" />
          </View>
        </Pressable>
      </View>
      <View style={[s.bar, { height: BAR_HEIGHT, ...shadows.md }]}>
        {/* Dark: the picture frosted under a dark veil. Light: a
            cream pane, near solid so the page does not show through the labels. */}
        <View style={[StyleSheet.absoluteFill, s.glass, !isDark && { borderColor: colors.tabBarBorder }]}>
          <Image source={art} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={lowEnd ? 12 : 40} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : alpha(colors.tabBarBg, 0.95) }]} />
        </View>

        <View style={s.row}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key]
            const isFocused = state.index === index

            const onPress = () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              })
              // Named by key rather than by name: the key is what is unique,
              // and it is what navigateToTab expects.
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key)
              }
            }

            return (
              <TabItem
                key={route.key}
                route={route}
                isFocused={isFocused}
                center={index === centerIndex}
                options={options}
                colors={colors}
                onPress={onPress}
              />
            )
          })}
        </View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
  },
  bar: { borderRadius: 30 },
  logoRow: { alignItems: 'center', marginBottom: DISC_TOP + LOGO_GAP },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // The whole disc: the mark carries its own ground, so any gap shows it as a square.
  logoImg: { width: LOGO_SIZE, height: LOGO_SIZE },
  glass: {
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabInner: { alignItems: 'center', justifyContent: 'center', gap: 3, width: '100%' },
  label: { fontSize: 10, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  disc: {
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: DISC_SIZE / 2,
    marginTop: -DISC_RISE,
    overflow: 'hidden',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.6,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
})

/** The five tabs, as the tabs layout declares them, for the bar shown outside it. */
const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'الرئيسية', icon: 'home' },
  { name: 'surahs', title: 'القرآن', icon: 'mushaf' },
  { name: 'reciters', title: 'الاستماع', icon: 'headphones' },
  { name: 'library', title: 'المكتبة', icon: 'book' },
  { name: 'downloads', title: 'التحميلات', icon: 'download' },
]

/**
 * The same bar on a page outside the tabs — the settings pages — where no tab
 * is the current one. A tap goes back into the tabs, to the one tapped.
 */
export function StandaloneTabBar() {
  const router = useRouter()
  const props = {
    state: {
      index: -1,
      routes: TABS.map((tab) => ({ key: tab.name, name: tab.name })),
    },
    descriptors: Object.fromEntries(TABS.map((tab) => [tab.name, {
      options: {
        title: tab.title,
        tabBarIcon: ({ color }: { color: string }) => <Icon name={tab.icon} size={22} color={String(color)} />,
      },
    }])),
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: (key: string) =>
      router.navigate((key === 'index' ? '/(tabs)' : `/(tabs)/${key}`) as never),
  }
  return <GlassTabBar {...(props as unknown as BottomTabBarProps)} keepHeight />
}
