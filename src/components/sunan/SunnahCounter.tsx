import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import * as Haptics from 'expo-haptics'
import type { CountStep } from '@/sunanMeta'
import { toArabicNum } from '@/sunan'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

const SIZE = 132
const R = 60
const ROUND = 2 * Math.PI * R

/**
 * The beads inside a sunnah that is counted — ٣٣ و٣٣ و٣٤ — one step after
 * another on one round button. Finishing the last says so to `onDone`.
 */
export function SunnahCounter({ steps, onDone }: { steps: CountStep[]; onDone: () => void }) {
  const { colors, radius, typography } = useTokens()
  const [at, setAt] = useState({ step: 0, n: 0 })
  const finished = at.step >= steps.length
  const step = steps[Math.min(at.step, steps.length - 1)]
  const part = finished ? 1 : at.n / step.times

  const tap = () => {
    if (finished) return
    if (at.n + 1 < step.times) { setAt({ step: at.step, n: at.n + 1 }); return }
    // The end of a step is felt more than a single count.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {})
    setAt({ step: at.step + 1, n: 0 })
    if (at.step + 1 >= steps.length) onDone()
  }

  return (
    <View style={s.wrap}>
      <Text style={[s.phrase, { color: colors.textPrimary, fontFamily: typography.arabicBookBold }]}>
        {finished ? 'تقبّل الله' : step.text}
      </Text>
      <PressableScale
        onPress={tap}
        disabled={finished}
        haptic="Light"
        scaleTo={0.95}
        accessibilityLabel={finished ? 'خلّصت العدّ' : `${step.text}، ${toArabicNum(at.n)} من ${toArabicNum(step.times)}`}
      >
        <View style={s.dial}>
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.waveTrack} strokeWidth={7} fill={colors.goldWash} />
            <Circle
              cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.primary} strokeWidth={7} fill="none" strokeLinecap="round"
              strokeDasharray={`${ROUND} ${ROUND}`} strokeDashoffset={ROUND * (1 - part)}
              opacity={part ? 1 : 0}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          </Svg>
          {finished ? (
            <Icon name="check" size={40} color={colors.primary} />
          ) : (
            <>
              <Text style={[s.n, { color: colors.textPrimary, fontSize: typography.display }]}>{toArabicNum(at.n)}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: typography.caption }}>من {toArabicNum(step.times)}</Text>
            </>
          )}
        </View>
      </PressableScale>

      <View style={s.steps}>
        {steps.length > 1 ? steps.map((x, i) => (
          <View
            key={x.text}
            style={[s.step, { borderRadius: radius.full, borderColor: i === at.step ? colors.primary : colors.border, backgroundColor: i < at.step ? colors.goldWash : 'transparent' }]}
          >
            {i < at.step ? <Icon name="check" size={11} color={colors.primary} /> : null}
            <Text style={{ color: i <= at.step ? colors.textPrimary : colors.textSecondary, fontSize: typography.caption }}>
              {toArabicNum(x.times)}
            </Text>
          </View>
        )) : null}
        {at.n || at.step ? (
          <PressableScale onPress={() => setAt({ step: 0, n: 0 })} haptic="Light" scaleTo={0.92}>
            <View style={[s.step, { borderRadius: radius.full, borderColor: colors.borderControl }]}>
              <Icon name="repeat" size={12} color={colors.textPrimary} />
              <Text style={{ color: colors.textPrimary, fontSize: typography.caption }}>من الأول</Text>
            </View>
          </PressableScale>
        ) : null}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14, paddingVertical: 14 },
  phrase: { fontSize: 20, lineHeight: 36, textAlign: 'center', writingDirection: 'rtl' },
  dial: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  n: { fontWeight: '800', lineHeight: 46 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, minHeight: 34 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, minHeight: 32, paddingHorizontal: 12 },
})
