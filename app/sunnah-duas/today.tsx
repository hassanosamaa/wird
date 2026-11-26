import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { SUNNAH_DUAS } from '@/sunnahDuas'
import { useUnlocks, useLap } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { SurfaceCard } from '@/components/ui'
import { CoverScrollPage } from '@/components/CoverPage'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const KEY = 'sunnah-duas'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The wird's dua: today's one alone, in order through the fifty and round again. */
export default function TodayDuaScreen() {
  const { colors, typography } = useTokens()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, SUNNAH_DUAS.length)
  const marked = useDaily((s) => (s.todayProgress()['dua'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  const dua = SUNNAH_DUAS[lap.today - 1]
  const size = typography.quranDefault * 0.9

  return (
    <CoverScrollPage
      cover={COVER}
      title="دعاء اليوم"
      meta={`${toArabicNum(lap.today)} من ${toArabicNum(SUNNAH_DUAS.length)} · من أدعية السنة`}
    >
      <View style={s.body}>
        <SurfaceCard padding={20} radius={18} flat>
          <Text
            style={[
              s.text,
              {
                color: colors.textPrimary,
                fontSize: size,
                lineHeight: size * typography.lineHeightArabic,
                fontFamily: typography.arabicBook,
              },
            ]}
          >
            {dua.text}
          </Text>
          <Text style={[s.source, { color: colors.secondary }]}>{dua.source}</Text>
        </SurfaceCard>

        <PressableScale onPress={() => toggle('dua')} haptic="Medium" scaleTo={0.97}>
          <View
            style={[
              s.markBtn,
              {
                borderRadius: 18,
                backgroundColor: marked ? alpha(colors.success, 0.12) : colors.primary,
                borderColor: marked ? colors.success : 'transparent',
                borderWidth: marked ? 1 : 0,
              },
            ]}
          >
            <Icon name="check" size={16} color={marked ? colors.success : colors.textOnPrimary} />
            <Text style={[s.markTxt, { color: marked ? colors.success : colors.textOnPrimary }]}>
              {marked ? 'تمّ تعليمه في وردك' : 'دعوت به — علّمه في وردك'}
            </Text>
          </View>
        </PressableScale>
      </View>
    </CoverScrollPage>
  )
}

const s = StyleSheet.create({
  body: { marginTop: 12, gap: 14 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  source: { fontSize: 12, fontWeight: '700', marginTop: 12, textAlign: 'left' },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  markTxt: { fontSize: 14, fontWeight: '700' },
})
