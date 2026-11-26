import React from 'react'
import { Share, StyleSheet, Text, View } from 'react-native'
import { STAGE_LABEL, type Lap, type Stage } from '@/store/unlocks'
import { SurfaceCard } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const HOW: Record<Stage, string> = {
  read: 'اقرأه بتمعّن وافهم معناه.',
  recite: 'سمّعه لنفسك من الذاكرة الأول، وبعدين اكشفه وراجع.',
  teach: 'اشرحه لحد من أهلك أو أصحابك، أو ابعتهوله.',
}

export function lapTitle(lap: Lap): string {
  return `الدورة ${toArabicNum(lap.lap + 1)} · ${STAGE_LABEL[lap.stage]}`
}

export function markLabel(stage: Stage, marked: boolean): string {
  if (marked) return 'تمّ تعليمه في وردك'
  if (stage === 'recite') return 'سمّعته — علّمه في وردك'
  if (stage === 'teach') return 'شرحته لحد — علّمه في وردك'
  return 'قرأته — علّمه في وردك'
}

/** What today asks of the item: read it, recite it, or pass it on. */
export function StageBanner({ lap }: { lap: Lap }) {
  const { colors } = useTokens()
  return (
    <SurfaceCard padding={14} style={{ borderColor: alpha(colors.secondary, 0.35) }}>
      <Text style={[s.title, { color: colors.secondary }]}>{lapTitle(lap)}</Text>
      <Text style={[s.how, { color: colors.textSecondary }]}>{HOW[lap.stage]}</Text>
    </SurfaceCard>
  )
}

/** Covers the text on a recite day until the reader has tried it from memory. */
export function RevealGate({ onReveal }: { onReveal: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <SurfaceCard padding={22}>
      <View style={s.gate}>
        <Icon name="eyeOff" size={26} color={colors.textSecondary} />
        <Text style={[s.how, { color: colors.textSecondary, textAlign: 'center' }]}>
          النص مخفي — سمّعه لنفسك الأول
        </Text>
        <PressableScale onPress={onReveal} haptic="Light" scaleTo={0.96}>
          <View style={[s.btn, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
            <Text style={[s.btnTxt, { color: colors.textPrimary }]}>اكشف وراجع</Text>
          </View>
        </PressableScale>
      </View>
    </SurfaceCard>
  )
}

/** Hands the text to whichever app the reader uses to send it on. */
export function ShareButton({ message }: { message: string }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={() => Share.share({ message }).catch(() => {})} haptic="Light" scaleTo={0.97}>
      <View style={[s.share, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
        <Icon name="share" size={16} color={colors.textPrimary} />
        <Text style={[s.btnTxt, { color: colors.textPrimary }]}>ابعته لحد</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '800', textAlign: 'left' },
  how: { fontSize: 13, lineHeight: 22, textAlign: 'left', marginTop: 4, writingDirection: 'rtl' },
  gate: { alignItems: 'center', gap: 10 },
  btn: { borderWidth: 1, paddingVertical: 9, paddingHorizontal: 22 },
  btnTxt: { fontSize: 14, fontWeight: '700' },
  share: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
})
