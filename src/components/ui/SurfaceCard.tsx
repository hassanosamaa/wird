import React from 'react'
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { LinearGradient } from 'expo-linear-gradient'
import { glassSurface, LIGHT_GLASS } from '@/theme/glass'
import { useGlassScope } from './GlassScope'

interface SurfaceCardProps {
  children: React.ReactNode
  /** Emphasised state — tinted fill and accent border. */
  active?: boolean
  /** Accent used by `active` and `tone`. Defaults to the primary colour. */
  accent?: string
  /** Permanently tinted card (e.g. "last read" callouts). */
  tone?: boolean
  padding?: number
  radius?: number
  /** Drop the shadow — for rows inside an already-elevated container. */
  flat?: boolean
  /**
   * Let what is behind show through, blurred.
   *
   * Only for a card standing on a picture rather than on the page's own
   * ground — on the ground there is nothing behind to see and the blur is
   * paid for twice. See the note in the body about why it is this opaque.
   */
  glass?: boolean
  /** Light mode only: the home page's milky frost instead of the smoked glass. */
  frost?: boolean
  /**
   * Drop the surface entirely — no fill, border or shadow — so the content
   * sits straight on the page's own ground.
   */
  bare?: boolean
  style?: StyleProp<ViewStyle>
}

/**
 * The standard content surface: one radius, one border and one shadow for
 * every card and list row in the app. Blur-free so it stays cheap in long
 * lists — reach for `GlassCard` only for hero surfaces.
 */
export function SurfaceCard({
  children,
  active = false,
  accent,
  tone = false,
  padding = 14,
  radius,
  flat = false,
  glass: glassProp,
  frost = false,
  bare = false,
  style,
}: SurfaceCardProps) {
  const { colors, radius: r, shadows, isDark } = useTokens()
  // On a cover page every card is glass unless it says otherwise.
  const scoped = useGlassScope()
  const glass = glassProp ?? scoped
  const lowEnd = useLowEndDevice()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const tint = accent ?? colors.primary
  const highlighted = active || tone

  if (bare) {
    return <View style={[{ padding }, style]}>{children}</View>
  }

  const shell: ViewStyle = {
    borderRadius: radius ?? r.lg,
    borderWidth,
    borderColor: highlighted ? alpha(tint, 0.38) : colors.border,
  }

  if (glass) {
    /*
     * Glass, and still readable. The weights — and why the light theme
     * cannot use the dark theme's — are in `glassSurface`.
     */
    const base = glassSurface(colors, isDark)
    const g = frost && !isDark
      ? { ...base, background: LIGHT_GLASS.frost, border: LIGHT_GLASS.frostEdge, highlight: LIGHT_GLASS.frostSheen }
      : base
    return (
      <View
        style={[
          shell,
          {
            borderColor: highlighted ? alpha(tint, 0.38) : g.border,
            // Glass cards are the home page's, rounded like the audio card.
            borderRadius: radius ?? 26,
          },
          st.clip,
          // No shadow: under a see-through card Android draws it as a grey box.
          null,
          style,
        ]}
      >
        {/* A slow phone skips the live blur but keeps the glass look. */}
        {!lowEnd && !isDark ? (
          <BlurView
            intensity={g.intensity}
            tint={isDark ? colors.glassTint : LIGHT_GLASS.tint}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: highlighted
                ? alpha(tint, isDark ? 0.16 : 0.2)
                : g.background,
            },
          ]}
        />
        <LinearGradient
          colors={[g.highlight, 'transparent']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[StyleSheet.absoluteFill, { height: 56 }]}
          pointerEvents="none"
        />
        <View style={{ padding }}>{children}</View>
      </View>
    )
  }

  const fill = highlighted ? alpha(tint, 0.1) : colors.surface
  return (
    <View
      style={[
        shell,
        { backgroundColor: fill, padding },
        // Under a see-through fill Android draws the shadow as a grey box with
        // a paler one inside it: a card that lets the page through has none.
        flat || seeThrough(fill) ? null : shadows.sm,
        style,
      ]}
    >
      {children}
    </View>
  )
}

/** Whether a colour lets what is under it show: rgba below 1, or #RRGGBBAA below ff. */
function seeThrough(c: string): boolean {
  const rgba = /^rgba\([^)]*,\s*([\d.]+)\s*\)$/.exec(c)
  if (rgba) return Number(rgba[1]) < 1
  if (/^#[0-9a-f]{8}$/i.test(c)) return c.slice(7).toLowerCase() !== 'ff'
  return c === 'transparent'
}

const st = StyleSheet.create({
  clip: { overflow: 'hidden' },
})
