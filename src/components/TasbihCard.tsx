import React, { useCallback } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { TasbihBeads } from '@/components/TasbihBeads'
import { SurfaceCard } from '@/components/ui'
import { useTasbih } from '@/store/tasbih'

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** How many beads a strand holds before it comes back round. */
function lapSize(target: number): number {
  if (target <= 34) return target
  if (target % 33 === 0) return 33
  if (target % 25 === 0) return 25
  return 33
}

const RING = 68

/**
 * The beads, on the front page.
 *
 * Counting is the whole of it, so the beads themselves are the button: a
 * dhikr told a hundred times is a hundred taps, and sending someone to
 * another screen for each of them would be the one thing that stops it being
 * used. The rest of the card opens the full strand, where the list is.
 */
export function TasbihCard() {
  const { colors, radius, typography } = useTokens()
  const router = useRouter()
  const { adhkar, activeId, todayCounts, increment, haptics } = useTasbih()

  const counts = todayCounts()
  const active = adhkar.find((d) => d.id === activeId) ?? adhkar[0]
  const count = active ? (counts[active.id] ?? 0) : 0

  const perLap = active ? lapSize(active.target) : 33
  const reached = active ? count >= active.target : false
  const inLap = reached ? perLap : count % perLap

  const tell = useCallback(() => {
    if (!active) return
    const next = increment(active.id)
    if (!haptics) return
    if (next >= active.target) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else if (next % perLap === 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
  }, [active, increment, haptics, perLap])

  if (!active) return null

  return (
    <SurfaceCard padding={14}>
      <View style={s.row}>
        {/* The beads are the button. */}
        <Pressable onPress={tell} hitSlop={6} style={s.ringWrap}>
          <TasbihBeads size={RING} perLap={perLap} inLap={inLap} complete={reached} />
          <View style={[s.ringCentre, { width: RING, height: RING }]}>
            <Text
              style={[
                s.count,
                { color: reached ? colors.success : colors.textPrimary },
              ]}
            >
              {toArabicNum(count)}
            </Text>
          </View>
        </Pressable>

        <PressableScale
          onPress={() => router.push('/tasbih' as never)}
          haptic="Light"
          scaleTo={0.98}
          style={s.flex}
        >
          <View style={s.text}>
            <Text
              style={[
                s.dhikr,
                { color: colors.textPrimary, fontFamily: typography.arabicQuran },
              ]}
              numberOfLines={1}
            >
              {active.text}
            </Text>
            <View style={s.metaRow}>
              <Text style={[s.meta, { color: colors.textSecondary }]}>
                {reached
                  ? 'تمّ — اضغط الخرز لتكمل'
                  : toArabicNum(count) + ' من ' + toArabicNum(active.target)}
              </Text>
              <View style={s.flex} />
              <View
                style={[
                  s.openBtn,
                  { borderColor: colors.border, borderRadius: radius.sm },
                ]}
              >
                <Text style={[s.openText, { color: colors.textSecondary }]}>
                  كل الأذكار
                </Text>
                <View style={s.chevron}>
                  <Icon name="chevron" size={12} color={colors.textSecondary} />
                </View>
              </View>
            </View>
          </View>
        </PressableScale>
      </View>

      {/* How far along, for a glance that does not stop to read numbers. */}
      <View style={[s.track, { backgroundColor: colors.separator }]}>
        <View
          style={[
            s.fill,
            {
              width: `${Math.min(100, (count / active.target) * 100)}%`,
              backgroundColor: reached ? colors.success : colors.primary,
            },
          ]}
        />
      </View>
    </SurfaceCard>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringCentre: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 18, fontWeight: '800', lineHeight: 24 },

  text: { gap: 6 },
  dhikr: { fontSize: 19, textAlign: 'left', lineHeight: 32 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { fontSize: 11, lineHeight: 16 },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  openText: { fontSize: 11, fontWeight: '600', lineHeight: 15 },
  chevron: { transform: [{ rotate: '90deg' }] },

  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 12 },
  fill: { height: '100%', borderRadius: 2 },
})
