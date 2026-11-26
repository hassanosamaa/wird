import React from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { compare, yesterdayKey } from '@/daySeal'
import type { DayLog } from '@/store/daily'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  visible: boolean
  onClose: () => void
  log: Record<string, DayLog>
  done: number
  asked: number
}

/**
 * Closing the day, on purpose.
 *
 * The day turns over at midnight whether this is opened or not — nothing
 * here changes what was already written down. It is only the one moment a
 * reader gets to actually look at what the day came to, against yesterday's
 * own, rather than have it quietly wiped and replaced the next time the app
 * is opened.
 */
export function DaySealSheet({ visible, onClose, log, done, asked }: Props) {
  const { colors, radius, shadows } = useTokens()
  const todayPct = asked ? done / asked : 0
  const result = compare(todayPct, log[yesterdayKey()])

  const toneColor =
    result.tone === 'up' ? colors.success
      : result.tone === 'down' ? colors.warning
        : colors.secondary

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]} onPress={onClose}>
        <Pressable
          style={[
            s.card,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderRadius: radius.lg,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View
            style={[s.badge, { backgroundColor: alpha(toneColor, 0.14), borderRadius: radius.full }]}
          >
            <Icon
              name={result.tone === 'up' ? 'flame' : result.tone === 'down' ? 'clock' : 'check'}
              size={28}
              color={toneColor}
            />
          </View>

          <Text style={[s.title, { color: colors.textPrimary }]}>{result.title}</Text>
          <Text style={[s.sub, { color: colors.textSecondary }]}>{result.sub}</Text>

          <Text style={[s.count, { color: colors.textSecondary }]}>
            {toArabicNum(done)} من {toArabicNum(asked)} أتمّتها اليوم
          </Text>

          <PressableScale onPress={onClose} haptic="Light" scaleTo={0.96} style={s.closeWrap}>
            <View style={[s.closeBtn, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Text style={[s.closeTxt, { color: colors.textOnPrimary }]}>تمام</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 360,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 26,
    alignItems: 'center',
  },
  badge: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 8, writingDirection: 'rtl' },
  count: { fontSize: 12, marginTop: 14 },
  closeWrap: { width: '100%', marginTop: 18 },
  closeBtn: { paddingVertical: 13, alignItems: 'center' },
  closeTxt: { fontSize: 15, fontWeight: '700' },
})
