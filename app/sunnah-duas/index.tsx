import React, { useEffect, useRef, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useNoteAdhkar, openingWords } from '@/store/lastAdhkar'
import { useResumeAt } from '@/hooks/useResumeAt'
import { StyleSheet, Text, View } from 'react-native'
import { SUNNAH_DUAS, DUA_NOTES } from '@/sunnahDuas'
import { useUnlocks, useLap } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { SurfaceCard, SectionHeading, GlassScope } from '@/components/ui'
import { CoverListPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const KEY = 'sunnah-duas'
const COVER = require('../../assets/duas-cover.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Fifty supplications from the Sunnah, then when and how a dua is answered.
 * One of them is the day's dua for the wird, in order, round and round.
 */
export default function SunnahDuasScreen() {
  const { colors, radius, typography } = useTokens()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const lap = useLap(KEY, SUNNAH_DUAS.length)
  const marked = useDaily((s) => (s.todayProgress()['dua'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  useEffect(() => { ensureStarted(KEY) }, [ensureStarted])

  // The dua in view, written down for «تابع»; opened from there, straight to it.
  const { at } = useLocalSearchParams<{ at?: string }>()
  const { listRef, onScrollToIndexFailed } = useResumeAt<(typeof SUNNAH_DUAS)[number]>(at != null ? Number(at) : null, true)
  const [inView, setInView] = useState<number | null>(null)
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems.find((v) => v.index != null)
    if (first?.index != null) setInView(first.index)
  }).current
  useNoteAdhkar(
    inView != null && SUNNAH_DUAS[inView]
      ? { kind: 'duas', kicker: 'أدعية من السنة', title: openingWords(SUNNAH_DUAS[inView].text), route: `/sunnah-duas?at=${inView}` }
      : null,
  )

  const size = typography.quranDefault * 0.82
  const textStyle = {
    color: colors.textPrimary,
    fontSize: size,
    lineHeight: size * typography.lineHeightArabic,
    fontFamily: typography.arabicBook,
  }
  const today = SUNNAH_DUAS[lap.today - 1]
  const subtitle = `${toArabicNum(SUNNAH_DUAS.length)} دعاءً من أدعية النبي ﷺ`

  return (
    <GlassScope.Provider value>
      <CoverListPage
        cover={COVER}
        title="أدعية من السنة"
        meta={subtitle}
        data={SUNNAH_DUAS}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        listRef={listRef}
        onScrollToIndexFailed={onScrollToIndexFailed}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        ListHeaderComponent={
          <View style={s.headerGap}>
          {today ? (
            <View style={s.todayWrap}>
              <SectionHeading title={`دعاء اليوم · ${toArabicNum(lap.today)}`} />
              <SurfaceCard padding={18} radius={18} flat active>
                <Text style={[s.text, textStyle]}>{today.text}</Text>
                <Text style={[s.source, { color: colors.secondary }]}>{today.source}</Text>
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
              <SectionHeading title="كل الأدعية" />
            </View>
          ) : null}
          </View>
        }
        renderItem={({ item, index }) => {
          const isToday = index + 1 === lap.today
          return (
            <SurfaceCard padding={18} radius={18} flat active={isToday}>
              <View style={s.head}>
                <View
                  style={[
                    s.num,
                    {
                      borderRadius: radius.full,
                      backgroundColor: isToday ? colors.primary : alpha(colors.secondary, 0.14),
                    },
                  ]}
                >
                  <Text style={[s.numTxt, { color: isToday ? colors.textOnPrimary : colors.secondary }]}>
                    {toArabicNum(index + 1)}
                  </Text>
                </View>
              </View>
              <Text style={[s.text, textStyle]}>{item.text}</Text>
              <Text style={[s.source, { color: colors.secondary }]}>{item.source}</Text>
            </SurfaceCard>
          )
        }}
        ListFooterComponent={
          <View style={s.notes}>
            {DUA_NOTES.map((note) => (
              <View key={note.title} style={s.note}>
                <SectionHeading title={note.title} />
                <SurfaceCard padding={18} radius={18} flat>
                  <View style={s.paras}>
                    {note.paragraphs.map((p, i) => (
                      <Text key={i} style={[s.text, textStyle]}>{p}</Text>
                    ))}
                  </View>
                </SurfaceCard>
              </View>
            ))}
          </View>
        }
      />
    </GlassScope.Provider>
  )
}

const s = StyleSheet.create({
  list: { gap: 12 },
  headerGap: { paddingTop: 12 },
  todayWrap: { gap: 12 },
  head: { flexDirection: 'row', marginBottom: 8 },
  num: { minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  numTxt: { fontSize: 13, fontWeight: '800' },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  source: { fontSize: 12, fontWeight: '700', marginTop: 10, textAlign: 'left' },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  markTxt: { fontSize: 14, fontWeight: '700' },
  notes: { gap: 0, marginTop: 0 },
  note: { gap: 2 },
  paras: { gap: 12 },
})
