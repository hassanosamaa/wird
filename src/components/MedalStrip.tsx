import React, { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { Medal } from '@/components/Medal'
import { TrackMedal } from '@/components/achievements/TrackMedal'
import { useAchievements, totalsOf, type Award } from '@/store/achievements'
import { fmt, reasonOf } from '@/achievements/tracks'
import { worthOf } from '@/components/achievements/AwardCard'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** How many medals sit beside the games button before the rest fold into a count. */
const SHOWN = 3

/**
 * The medals won, small, beside the games button. A tap names the medal,
 * and under its name is the way to the reader's level and all their points.
 */
export function MedalStrip() {
  const awards = useAchievements((s) => s.awards)
  const donations = useAchievements((s) => s.donations)
  const [open, setOpen] = useState<Award | 'none' | null>(null)
  const { colors } = useTokens()

  // The highest first, the newest among equals.
  const sorted = Object.values(awards).sort((a, b) => b.step - a.step || b.at - a.at)
  const shown = sorted.slice(0, SHOWN)
  const rest = sorted.length - shown.length
  const points = totalsOf(awards, donations).balance

  return (
    <>
      <View style={s.strip}>
        {shown.length ? (
          shown.map((a) => (
            <PressableScale key={a.id} onPress={() => setOpen(a)} haptic="Light" scaleTo={0.88} accessibilityLabel={a.name}>
              <TrackMedal track={a.track} cat={a.cat} step={a.step} size={24} />
            </PressableScale>
          ))
        ) : (
          // None yet: one dim medal, so the way to them is there from the first day.
          <PressableScale onPress={() => setOpen('none')} haptic="Light" scaleTo={0.88} accessibilityLabel="الأوسمة">
            <Medal tier={0} glyph={{ ion: 'star' }} size={24} />
          </PressableScale>
        )}
        {rest > 0 ? (
          <PressableScale onPress={() => setOpen(sorted[SHOWN])} haptic="Light" scaleTo={0.88}>
            <View style={[s.more, { borderColor: alpha('#E8C46E', 0.6), backgroundColor: alpha(colors.bgFrom, 0.6) }]}>
              <Text style={s.moreTxt}>+{toArabicNum(rest)}</Text>
            </View>
          </PressableScale>
        ) : null}
      </View>

      <MedalPopover state={open} points={points} medals={sorted.length} onClose={() => setOpen(null)} />
    </>
  )
}

function MedalPopover({
  state, points, medals, onClose,
}: { state: Award | 'none' | null; points: number; medals: number; onClose: () => void }) {
  const router = useRouter()
  const { colors, radius, shadows } = useTokens()
  const a = state && state !== 'none' ? state : null

  return (
    <Modal visible={state != null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={[s.card, { backgroundColor: colors.surfaceSolid, borderRadius: radius.xl, borderColor: alpha('#E8C46E', 0.5), ...shadows.lg }]}>
          {a ? (
            <>
              <TrackMedal track={a.track} cat={a.cat} step={a.step} size={84} />
              <Text style={[s.name, { color: colors.textPrimary }]}>{a.name}</Text>
              <Text style={[s.how, { color: colors.textSecondary }]}>عشان {reasonOf(a.track, a.step)}</Text>
              <Text style={[s.tier, { color: colors.primary }]}>{worthOf(a)}</Text>
            </>
          ) : (
            <>
              <Medal tier={0} glyph={{ ion: 'star' }} size={84} />
              <Text style={[s.name, { color: colors.textPrimary }]}>لسه مكسبتش أوسمة</Text>
              <Text style={[s.how, { color: colors.textSecondary }]}>
                سبّح، اقرا، صلّي وعلّم في وردك، والعب، وأول وسام هيظهر هنا.
              </Text>
            </>
          )}

          <PressableScale
            onPress={() => { onClose(); router.push('/medals' as never) }}
            haptic="Light"
            scaleTo={0.97}
            style={s.stretch}
          >
            <View style={[s.rank, { backgroundColor: alpha('#E8C46E', 0.14), borderColor: alpha('#E8C46E', 0.55), borderRadius: radius.lg }]}>
              <Icon name="trophy" size={18} color={colors.primary} />
              <View style={s.flex}>
                <Text style={[s.rankName, { color: colors.textPrimary }]}>أوسمتي والتبرّع</Text>
                <Text style={[s.rankLabel, { color: colors.textSecondary }]}>معاك {fmt(medals)} وسام</Text>
              </View>
              <Icon name="arrow" size={14} color={colors.textSecondary} />
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  more: { height: 24, minWidth: 24, paddingHorizontal: 5, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  moreTxt: { fontSize: 11, fontWeight: '800', color: '#E8C46E' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { alignSelf: 'stretch', alignItems: 'center', padding: 22, gap: 6, borderWidth: 1 },
  name: { fontSize: 20, fontWeight: '800', marginTop: 6, textAlign: 'center' },
  tier: { fontSize: 14, fontWeight: '800' },
  how: { fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 2 },
  stretch: { alignSelf: 'stretch', marginTop: 12 },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1 },
  flex: { flex: 1 },
  rankLabel: { fontSize: 11.5, fontWeight: '600', textAlign: 'left' },
  rankName: { fontSize: 15, fontWeight: '800', textAlign: 'left', marginTop: 1 },
})
