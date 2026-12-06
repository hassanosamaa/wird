import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useRouter } from 'expo-router'
import { useOnline } from '@/hooks/useOnline'
import { ON_FOG, useFogScope } from './FogScope'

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
  const fog = useFogScope()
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
      <Text style={[s.title, { color: fog ? ON_FOG.text : colors.textPrimary }]}>{title}</Text>
      {hint ? (
        <Text style={[s.hint, { color: fog ? ON_FOG.muted : colors.textSecondary }]}>{hint}</Text>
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

/** Messages that are really about the connection, whatever the screen wrote. */
const NETWORK_WORDS = /الإنترنت|الانترنت|الاتصال|اتصال|network|fetch/i

/**
 * Error placeholder with a retry affordance.
 *
 * When the device turns out to be offline it shows the offline state
 * instead of a red error: nothing is broken, there is just no connection.
 */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const online = useOnline()
  if (online === false || (online === null && NETWORK_WORDS.test(message))) {
    return <OfflineState onRetry={onRetry} />
  }
  return (
    <EmptyState
      icon="x"
      tone="error"
      title="حصلت مشكلة"
      hint={message}
      actionLabel={onRetry ? 'إعادة المحاولة' : undefined}
      onAction={onRetry}
    />
  )
}

/**
 * No connection — calm, not alarming, and pointing at what still works.
 * Retries by itself the moment the connection is back.
 */
export function OfflineState({ onRetry, compact = false }: { onRetry?: () => void; compact?: boolean }) {
  const { colors, radius } = useTokens()
  const fog = useFogScope()
  const router = useRouter()
  useOnline(onRetry)
  const tint = colors.secondary

  return (
    <View style={[s.wrap, compact && s.compact]}>
      <View style={[s.offlineHalo, { backgroundColor: alpha(tint, 0.1), borderColor: alpha(tint, 0.3) }]}>
        <View style={[s.offlineInner, { backgroundColor: alpha(tint, 0.14) }]}>
          <Icon name="offline" size={38} color={tint} />
        </View>
      </View>
      <Text style={[s.title, { color: fog ? ON_FOG.text : colors.textPrimary }]}>مفيش اتصال بالإنترنت</Text>
      <Text style={[s.hint, { color: fog ? ON_FOG.muted : colors.textSecondary }]}>
        الصفحة دي محتاجة نت. أول ما النت يرجع هتفتح لوحدها.
      </Text>

      <View style={[s.worksCard, { backgroundColor: alpha(tint, 0.07), borderColor: alpha(tint, 0.2), borderRadius: radius.md }]}>
        <Text style={[s.worksTitle, { color: fog ? ON_FOG.text : colors.textPrimary }]}>شغّال من غير نت:</Text>
        <Text style={[s.worksLine, { color: fog ? ON_FOG.muted : colors.textSecondary }]}>
          {'• المصحف والتفسير والبحث (بعد تحميل المصحف)\n'}
          {'• الأذكار والأحاديث والكتب وأسماء الله\n'}
          {'• التلاوات اللي حمّلتها'}
        </Text>
      </View>

      <View style={s.actions}>
        {onRetry ? (
          <PressableScale onPress={onRetry} haptic="Medium" scaleTo={0.95}>
            <View style={[s.action, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Text style={[s.actionText, { color: colors.textOnPrimary }]}>جرّب تاني</Text>
            </View>
          </PressableScale>
        ) : null}
        <PressableScale onPress={() => router.push('/downloads' as never)} haptic="Light" scaleTo={0.95}>
          <View style={[s.action, s.ghost, { borderColor: colors.primary, borderRadius: radius.md }]}>
            <Text style={[s.actionText, { color: colors.primary }]}>التحميلات</Text>
          </View>
        </PressableScale>
      </View>
    </View>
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
  compact: { paddingVertical: 20 },
  offlineHalo: {
    width: 104, height: 104, borderRadius: 52, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  offlineInner: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  worksCard: { alignSelf: 'stretch', borderWidth: 1, padding: 14, marginTop: 8, gap: 4 },
  worksTitle: { fontSize: 13, fontWeight: '700', textAlign: 'left' },
  worksLine: { fontSize: 13, lineHeight: 23, textAlign: 'left' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  ghost: { borderWidth: 1.2, backgroundColor: 'transparent' },
})
