import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

interface EmptyStateProps {
  icon?: IconName
  title: string
  hint?: string
  /** Optional recovery action. */
  actionLabel?: string
  onAction?: () => void
  /** Error styling — red icon halo. */
  tone?: 'neutral' | 'error'
}

/** Shared empty / error placeholder. */
export function EmptyState({
  icon = 'search',
  title,
  hint,
  actionLabel,
  onAction,
  tone = 'neutral',
}: EmptyStateProps) {
  const { colors, radius, shadows } = useTokens()
  const tint = tone === 'error' ? colors.error : colors.primary

  return (
    <View style={s.wrap}>
      <View
        style={[
          s.halo,
          { backgroundColor: alpha(tint, 0.1), borderColor: alpha(tint, 0.25) },
        ]}
      >
        <Icon name={icon} size={34} color={tint} />
      </View>
      <Text style={[s.title, { color: colors.textPrimary }]}>{title}</Text>
      {hint ? (
        <Text style={[s.hint, { color: colors.textSecondary }]}>{hint}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <PressableScale onPress={onAction} haptic="Medium" scaleTo={0.95}>
          <View
            style={[
              s.action,
              { backgroundColor: colors.primary, borderRadius: radius.md, ...shadows.primary },
            ]}
          >
            <Text style={[s.actionText, { color: colors.textOnPrimary }]}>{actionLabel}</Text>
          </View>
        </PressableScale>
      ) : null}
    </View>
  )
}

/** Error placeholder with a retry affordance. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="x"
      tone="error"
      title="تعذّر تحميل البيانات"
      hint={message}
      actionLabel={onRetry ? 'إعادة المحاولة' : undefined}
      onAction={onRetry}
    />
  )
}

const s = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    paddingHorizontal: 40,
    gap: 10,
  },
  halo: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  hint: { fontSize: 13, textAlign: 'center', lineHeight: 21 },
  action: { paddingHorizontal: 22, paddingVertical: 11, marginTop: 8 },
  actionText: { fontSize: 14, fontWeight: '700' },
})
