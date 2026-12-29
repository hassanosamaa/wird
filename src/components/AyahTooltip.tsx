import React from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'

export type AyahAction =
  | 'bookmark' | 'listen' | 'listenRepeat' | 'tafsir' | 'share' | 'favorite' | 'memorized'

export interface TooltipAnchor {
  x: number
  y: number
}

interface Props {
  anchor: TooltipAnchor
  bookmarked: boolean
  /** Marked as known by heart. */
  memorized: boolean
  listening: boolean
  onAction: (action: AyahAction) => void
}

const BUTTON = 46
const BAR_PADDING = 6
const ARM = 10

/**
 * The actions for a tapped ayah, shown as a bar beside the tap rather than a
 * sheet over the page, so the verse stays visible while choosing.
 *
 * The bar is positioned from the touch coordinates because an ayah is a run
 * of inline text with no measurable frame of its own.
 */
export function AyahTooltip({
  anchor, bookmarked, memorized, listening, onAction,
}: Props) {
  const { colors, radius, shadows } = useTokens()
  const { width: screenW, height: screenH } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  const actions: { key: AyahAction; icon: IconName; label: string }[] = [
    // Opens the count first, then plays this ayah alone. Repeating used to be
    // a button of its own here, which never said what it would repeat.
    { key: 'listen', icon: listening ? 'clock' : 'play', label: 'استماع' },
    { key: 'tafsir', icon: 'book', label: 'تفسير' },
    // Marking a verse is what the reader comes back to, so it says what it
    // does rather than where it goes: the mark itself is on the page.
    { key: 'bookmark', icon: 'bookmark', label: bookmarked ? 'إزالة العلامة' : 'علّم' },
    // Counted in the memorization progress; the bar stays up to show it took.
    { key: 'memorized', icon: memorized ? 'check' : 'memorize', label: memorized ? 'محفوظة' : 'حفظتها' },
    // Kept in «المفضلة», this verse or a run from it (SaveSheet).
    { key: 'favorite', icon: 'favorite', label: 'مفضلة' },
    { key: 'share', icon: 'share', label: 'مشاركة' },
  ]

  const barW = actions.length * BUTTON + BAR_PADDING * 2
  const barH = BUTTON + BAR_PADDING * 2 + 14

  // Keep the bar on screen rather than centred on a tap near the edge.
  const left = Math.max(12, Math.min(anchor.x - barW / 2, screenW - barW - 12))

  // Sits just below the tapped line, so the ayah itself stays uncovered and
  // the bar reads as belonging to it. Near the bottom of the screen it rides
  // up only as far as it must to stay fully visible.
  const maxTop = screenH - barH - insets.bottom - 12
  const top = Math.max(insets.top + 8, Math.min(anchor.y + ARM, maxTop))

  return (
    <View
      style={[
        s.bar,
        {
          left,
          top,
          width: barW,
          backgroundColor: colors.surfaceSolid,
          borderColor: colors.border,
          borderRadius: radius.lg,
          ...shadows.md,
        },
      ]}
    >
      {actions.map((a) => (
        <PressableScale
          key={a.key}
          onPress={() => onAction(a.key)}
          // Listening is the one action with a second form: a tap plays
          // the verse, holding asks how many times to play it. Nothing
          // else here has one, so nothing else takes the long press.
          onLongPress={a.key === 'listen' ? () => onAction('listenRepeat') : undefined}
          haptic="Light"
          scaleTo={0.88}
        >
          <View style={s.btn}>
            <View
              style={[
                s.iconWrap,
                {
                  backgroundColor: alpha(colors.primary, 0.1),
                  borderRadius: radius.sm,
                },
              ]}
            >
              <Icon name={a.icon} size={17} color={colors.primary} />
            </View>
            <Text style={[s.label, { color: colors.textSecondary }]}>
              {a.label}
            </Text>
          </View>
        </PressableScale>
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    padding: BAR_PADDING,
    borderWidth: StyleSheet.hairlineWidth,
  },
  btn: { width: BUTTON, alignItems: 'center', gap: 3 },
  iconWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 9, fontWeight: '600' },
})
