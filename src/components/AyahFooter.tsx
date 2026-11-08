import React from 'react'
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'

export interface FooterContent {
  title: string
  subtitle?: string
  body: string
  loading: boolean
}

interface Props {
  content: FooterContent
  onClose: () => void
  /** Lifted above the global player bar when one is on screen. */
  bottomOffset?: number
}

/**
 * A panel docked to the bottom of the reader for whatever an ayah action
 * produced — tafsir, for now.
 *
 * It takes a share of the screen rather than covering it, so the ayah it
 * explains stays in view above. Its height is capped and the text scrolls,
 * since a tafsir can run long.
 */
export function AyahFooter({ content, onClose, bottomOffset = 0 }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const { height: screenH } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        s.panel,
        {
          bottom: bottomOffset,
          maxHeight: screenH * 0.42,
          backgroundColor: colors.surfaceSolid,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom + 12,
          ...shadows.lg,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
        },
      ]}
    >
      <View style={s.head}>
        <View style={s.headText}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
            numberOfLines={1}
          >
            {content.title}
          </Text>
          {content.subtitle ? (
            <Text style={[s.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {content.subtitle}
            </Text>
          ) : null}
        </View>

        <PressableScale onPress={onClose} haptic="Light" scaleTo={0.9}>
          <View
            style={[
              s.close,
              {
                backgroundColor: alpha(colors.textSecondary, 0.1),
                borderRadius: radius.md,
              },
            ]}
          >
            <Icon name="x" size={15} color={colors.textPrimary} />
          </View>
        </PressableScale>
      </View>

      <View style={[s.rule, { backgroundColor: colors.separator }]} />

      {content.loading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.bodyWrap}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[s.body, { color: colors.textPrimary }]}>{content.body}</Text>
        </ScrollView>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headText: { flex: 1 },
  title: { fontWeight: '700' },
  subtitle: { fontSize: 11, marginTop: 2 },
  close: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },

  loading: { paddingVertical: 28, alignItems: 'center' },
  bodyWrap: { paddingHorizontal: 16, paddingTop: 12 },
  body: { fontSize: 14, lineHeight: 26, textAlign: 'right' },
})
