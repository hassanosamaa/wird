import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { IconBadge } from './IconBadge'
import { SurfaceCard } from './SurfaceCard'

interface ListRowProps {
  title: string
  subtitle?: string
  /** Leading icon rendered in an `IconBadge`. */
  icon?: IconName
  /** Tint for the leading badge. */
  iconColor?: string
  /** Replaces the leading badge entirely (e.g. a numbered tile). */
  leading?: React.ReactNode
  /** Trailing slot. Defaults to a chevron when `onPress` is set. */
  trailing?: React.ReactNode
  /** Hide the default trailing chevron. */
  noChevron?: boolean
  onPress?: () => void
  onLongPress?: () => void
  active?: boolean
  /** Accent for the active state. */
  accent?: string
  titleLines?: number
  /** Stand on a photograph rather than on the page's own ground. */
  glass?: boolean
  /** No card at all — the row sits on the page's picture, a hairline under it. */
  bare?: boolean
  /**
   * A slim bar under the text, 0–1. Only for a row that is partway through
   * something measurable — a recitation, a download — never a guess.
   */
  progress?: number
  style?: StyleProp<ViewStyle>
}

/**
 * The app's canonical list row — leading badge, right-aligned Arabic title
 * and subtitle, trailing affordance — with press feedback built in.
 */
export function ListRow({
  title,
  subtitle,
  icon,
  iconColor,
  leading,
  trailing,
  noChevron = false,
  onPress,
  onLongPress,
  active = false,
  accent,
  titleLines = 1,
  glass,
  bare = false,
  progress,
  style,
}: ListRowProps) {
  const { colors, typography } = useTokens()

  const body = (
    <SurfaceCard
      active={active}
      accent={accent}
      glass={glass}
      bare={bare}
      style={bare
        ? [{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, style]
        : style}
    >
      <View style={s.row}>
        {leading ?? (icon ? <IconBadge icon={icon} color={iconColor} /> : null)}

        <View style={s.text}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.body }]}
            numberOfLines={titleLines}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[s.subtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
          {progress != null ? (
            <View style={[s.track, { backgroundColor: colors.separator }]}>
              <View
                style={[
                  s.fill,
                  {
                    width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`,
                    backgroundColor: accent ?? colors.secondary,
                  },
                ]}
              />
            </View>
          ) : null}
        </View>

        {trailing ??
          (onPress && !noChevron ? (
            <Icon name="arrow" size={16} color={colors.iconInactive} />
          ) : null)}
      </View>
    </SurfaceCard>
  )

  if (!onPress && !onLongPress) return body

  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} haptic="Light" scaleTo={0.98}>
      {body}
    </PressableScale>
  )
}

/** Numbered tile used in place of an icon badge (surah numbers, track order). */
export function NumberTile({ value, active = false }: { value: React.ReactNode; active?: boolean }) {
  const { colors, radius } = useTokens()
  return (
    <View
      style={[
        s.numTile,
        {
          borderRadius: radius.md,
          backgroundColor: active ? colors.primary : colors.surface2,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text
        style={[
          s.numText,
          { color: active ? colors.textOnPrimary : colors.primary },
        ]}
      >
        {value}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  title: { fontWeight: '600', textAlign: 'start' },
  subtitle: { fontSize: 12, marginTop: 2, textAlign: 'start' },
  track: { height: 3, borderRadius: 2, marginTop: 7, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
  numTile: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { fontSize: 14, fontWeight: '700' },
})
