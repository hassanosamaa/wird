import React, { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getPrayerDay } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePrayerSettings } from '@/store/prayer'
import { useDaily } from '@/store/daily'
import { prayerWindows, PRAYERS, minutesOfClock } from '@/prayers'
import { RAWATIB, ratibaState, canMarkRatiba, countRawatib } from '@/rawatib'
import { Screen, ScreenHeader, SurfaceCard } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const ID = 'sunnah-prayers'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The five confirmed sunnahs, each marked in its own prayer's time. */
export default function RawatibScreen() {
  const { colors, radius } = useTokens()
  const { city, country, method, tune } = usePrayerSettings()
  const { data: day } = useApi(() => getPrayerDay(city, country, method), [city, country, method, tune])
  const timings = day?.timings
  const windows = useMemo(() => prayerWindows(timings), [timings])

  const mask = useDaily((s) => s.todayProgress()[ID] ?? 0)
  const toggleFlag = useDaily((s) => s.toggleFlag)

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const mins = now.getHours() * 60 + now.getMinutes()

  const done = countRawatib(mask)
  const all = done === RAWATIB.length

  return (
    <Screen>
      <ScreenHeader
        title="السنن الرواتب"
        subtitle={`${toArabicNum(done)} من ${toArabicNum(RAWATIB.length)} · اثنتا عشرة ركعة في اليوم والليلة`}
      />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {RAWATIB.map((r, i) => {
          const state = ratibaState(i, mask, mins, windows)
          const can = canMarkRatiba(i, mins, windows)
          const prayer = PRAYERS[r.prayer]
          const opens = minutesOfClock(timings?.[prayer.key])
          const status =
            state === 'done' ? 'صلّيتها'
              : state === 'gone' ? `فاتت — خرج وقت ${prayer.label}`
                : state === 'soon' ? `تبدأ مع أذان ${prayer.label}${opens != null ? ` (${toArabicNum(clock(opens))})` : ''}`
                  : 'وقتها الآن — اضغط لما تصلّيها'
          const tone =
            state === 'done' ? colors.success
              : state === 'gone' ? colors.error
                : state === 'now' ? colors.primary
                  : colors.textSecondary

          return (
            <PressableScale
              key={r.label}
              onPress={can ? () => toggleFlag(ID, i) : undefined}
              haptic={can ? 'Medium' : null}
              scaleTo={can ? 0.98 : 1}
            >
              <SurfaceCard padding={16} active={state === 'now'} style={state === 'gone' || state === 'soon' ? s.dim : undefined}>
                <View style={s.row}>
                  <View
                    style={[
                      s.box,
                      {
                        borderRadius: radius.sm,
                        borderColor: state === 'done' ? colors.success : colors.borderControl,
                        backgroundColor: state === 'done' ? colors.success : 'transparent',
                      },
                    ]}
                  >
                    {state === 'done' ? <Icon name="check" size={16} color={colors.textOnPrimary} /> : null}
                    {state === 'gone' ? <Icon name="x" size={14} color={colors.error} /> : null}
                  </View>
                  <View style={s.info}>
                    <Text style={[s.label, { color: colors.textPrimary }]}>
                      {r.label}: {r.rakaat}
                    </Text>
                    {r.note ? (
                      <Text style={[s.note, { color: colors.textSecondary }]}>{r.note}</Text>
                    ) : null}
                    <Text style={[s.status, { color: tone }]}>{status}</Text>
                  </View>
                </View>
              </SurfaceCard>
            </PressableScale>
          )
        })}

        {all ? (
          <SurfaceCard padding={16} style={{ borderColor: alpha(colors.success, 0.5) }}>
            <Text style={[s.allDone, { color: colors.success }]}>
              تمّت السنن الرواتب اليوم، واتعلّمت في وردك
            </Text>
          </SurfaceCard>
        ) : null}
      </ScrollView>
    </Screen>
  )
}

function clock(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = String(mins % 60).padStart(2, '0')
  return `${h}:${m}`
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  box: {
    width: 26,
    height: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  info: { flex: 1, gap: 4 },
  label: { fontSize: 15, fontWeight: '700', textAlign: 'left', writingDirection: 'rtl' },
  note: { fontSize: 12, lineHeight: 20, textAlign: 'left', writingDirection: 'rtl' },
  status: { fontSize: 12, fontWeight: '700', textAlign: 'left', writingDirection: 'rtl' },
  dim: { opacity: 0.6 },
  allDone: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
})
