import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { EMBER, EmberScreen, EmberCard, EmberChip, EmberShine } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { CountRing, TasbihStage } from '@/components/TasbihTemplates'
import { DhikrEditor } from '@/components/DhikrEditor'
import { useTasbih } from '@/store/tasbih'
import { useShallow } from 'zustand/react/shallow'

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

export default function TasbihScreen() {
  const { typography } = useTokens()
  const {
    adhkar, activeId, setActive, todayCounts, increment, undo,
    haptics, setHaptics, template,
  } = useTasbih(useShallow((s) => ({ adhkar: s.adhkar, activeId: s.activeId, setActive: s.setActive, todayCounts: s.todayCounts, increment: s.increment, undo: s.undo, haptics: s.haptics, setHaptics: s.setHaptics, template: s.template, counts: s.counts, day: s.day })))

  /*
   * Arriving from the day's list, which named the dhikr it meant.
   *
   * Applied once. Choosing something else from the list below has to stick:
   * re-selecting on every render would snap the beads back to whatever the
   * link asked for and make the list underneath unusable.
   */
  const { dhikr } = useLocalSearchParams<{ dhikr?: string }>()
  const fromWird = typeof dhikr === 'string' && !!dhikr
  const applied = useRef<string | null>(null)
  useEffect(() => {
    if (typeof dhikr !== 'string' || !dhikr) return
    if (applied.current === dhikr) return
    applied.current = dhikr
    if (adhkar.some((d) => d.id === dhikr)) setActive(dhikr)
  }, [dhikr, adhkar, setActive])

  /*
   * Read as a value, not through the store's getter.
   *
   * `countOf` keeps the same identity however much is counted, so anything
   * worked out from it and remembered would never be worked out again — the
   * day's total would have sat at whatever it was on the first render.
   */
  const counts = todayCounts()

  const [editing, setEditing] = useState(false)

  const active = adhkar.find((d) => d.id === activeId) ?? adhkar[0]
  const count = active ? (counts[active.id] ?? 0) : 0

  const perLap = active ? lapSize(active.target) : 33
  const reached = active ? count >= active.target : false
  const laps = Math.floor(count / perLap)


  const tell = useCallback(() => {
    if (!active) return
    const next = increment(active.id)
    if (!haptics) return
    // A heavier knock when a lap closes or the whole count is done, so the
    // hand can keep the tally without the eye.
    if (next >= active.target) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else if (next % perLap === 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
  }, [active, increment, haptics, perLap])

  const total = useMemo(
    () => adhkar.reduce((sum, d) => sum + (counts[d.id] ?? 0), 0),
    [adhkar, counts]
  )

  return (
    // The beads and the ring read the app's tokens: in the dark scope they
    // sit right on the ember ground whatever the app itself is set to.
    <ThemeScope mode="dark">
    <EmberScreen
      right={
        <EmberChip
          label={total > 0 ? `${toArabicNum(total)} تسبيحة النهارده` : 'السبحة'}
          icon="beads"
          tone={total > 0 ? 'gold' : 'dim'}
        />
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {!active ? (
          <EmberCard>
            <Text style={[s.empty, { color: EMBER.muted }]}>
              مفيش أذكار في قايمتك. دوس «تعديل» تحت وضيف أول ذكر.
            </Text>
          </EmberCard>
        ) : (
          <>
            {/* ── What to say, and how many ──────────────────────────────── */}
            <EmberCard style={s.sayCard}>
              <Text style={[s.sayLabel, { color: EMBER.muted }]}>• قول</Text>
              <Text style={[s.dhikr, { color: EMBER.text, fontFamily: typography.arabicBookBold }]}>
                {active.text}
              </Text>
              <View style={s.howMany}>
                <View style={s.timesPill}>
                  <Text style={s.timesTxt}>× {toArabicNum(active.target)}</Text>
                </View>
                <Text style={[s.howManyTxt, { color: EMBER.muted }]}>
                  {reached
                    ? 'خلصت العدد، تقبّل الله'
                    : `فاضل ${toArabicNum(active.target - count)} من ${toArabicNum(active.target)}`}
                </Text>
              </View>
              <View style={s.progressTrack}>
                <View
                  style={[
                    s.progressFill,
                    {
                      width: `${Math.min(1, count / Math.max(1, active.target)) * 100}%`,
                      backgroundColor: reached ? EMBER.good : EMBER.gold,
                    },
                  ]}
                />
              </View>
            </EmberCard>

            {/* ── The chosen template: tap anywhere on it to count ──────── */}
            <TasbihStage key={active.id} template={template} count={count} target={active.target} onTap={tell} />

            <Pressable onPressIn={tell} accessibilityRole="button" accessibilityLabel="سبّح">
              <CountRing count={count} target={active.target} done={reached} />
            </Pressable>
            {laps > 0 && !reached ? (
              <Text style={[s.laps, { color: EMBER.gold }]}>{toArabicNum(laps)} دورة</Text>
            ) : reached ? (
              <Text style={[s.laps, { color: EMBER.good }]}>تمّ — تقبّل الله</Text>
            ) : null}
            <Text style={[s.hint, { color: EMBER.faint }]}>دوس في أي مكان على السبحة عشان تعدّ</Text>

            {/* ── Undo and haptics. No reset: one stray tap would wipe the
                 day's count, and undo already takes back a bead at a time. */}
            <View style={s.tools}>
              <Tool icon="arrow" label="تراجع" onPress={() => undo(active.id)} />
              <Tool
                icon={haptics ? 'volume' : 'x'}
                label={haptics ? 'الاهتزاز شغّال' : 'من غير اهتزاز'}
                active={haptics}
                onPress={() => setHaptics(!haptics)}
              />
            </View>
          </>
        )}

        {/* ── The list — not when the wird opened one dhikr: then the page
             is that dhikr alone, with nothing else to tap by mistake. ── */}
        {fromWird ? null : (
          <>
            <View style={s.listHead}>
              <Text style={[s.listTitle, { color: EMBER.text }]}>أذكارك</Text>
              <View style={s.flex} />
              <PressableScale onPress={() => setEditing(true)} haptic="Light" scaleTo={0.95}>
                <View style={s.editBtn}>
                  <Icon name="edit" size={13} color={EMBER.text} />
                  <Text style={[s.editText, { color: EMBER.text }]}>تعديل</Text>
                </View>
              </PressableScale>
            </View>

            <EmberCard style={s.list}>
              {adhkar.map((dhikr, index) => {
                const done = counts[dhikr.id] ?? 0
                const isActive = dhikr.id === active?.id
                const finished = done >= dhikr.target
                return (
                  <PressableScale key={dhikr.id} onPress={() => setActive(dhikr.id)} haptic="Light" scaleTo={0.98}>
                    <View
                      style={[
                        s.row,
                        index > 0 && s.rowRule,
                        isActive && { backgroundColor: EMBER.goldSoft },
                      ]}
                    >
                      <View
                        style={[
                          s.rowDot,
                          { backgroundColor: finished ? EMBER.good : isActive ? EMBER.gold : EMBER.faint },
                        ]}
                      />
                      <Text
                        style={[
                          s.rowText,
                          { color: isActive ? EMBER.gold : EMBER.text, fontFamily: typography.arabicQuran },
                        ]}
                        numberOfLines={1}
                      >
                        {dhikr.text}
                      </Text>
                      <Text style={[s.rowCount, { color: finished ? EMBER.good : EMBER.muted }]}>
                        {toArabicNum(done)}/{toArabicNum(dhikr.target)}
                      </Text>
                    </View>
                  </PressableScale>
                )
              })}
            </EmberCard>
          </>
        )}
      </ScrollView>

      <DhikrEditor visible={editing} onClose={() => setEditing(false)} />
    </EmberScreen>
    </ThemeScope>
  )
}

function Tool({
  icon, label, onPress, active = false,
}: {
  icon: React.ComponentProps<typeof Icon>['name']
  label: string
  onPress: () => void
  active?: boolean
}) {
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.95} style={s.flex}>
      <View
        style={[
          s.tool,
          active && { borderColor: alpha(EMBER.gold, 0.5), backgroundColor: EMBER.goldSoft },
        ]}
      >
        <EmberShine radius={999} />
        <Icon name={icon} size={15} color={active ? EMBER.gold : EMBER.muted} />
        <Text style={[s.toolText, { color: active ? EMBER.gold : EMBER.muted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 60, gap: 14 },

  empty: { fontSize: 13.5, textAlign: 'center', lineHeight: 22 },

  sayCard: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  sayLabel: { fontSize: 12.5, fontWeight: '700', alignSelf: 'flex-start' },
  dhikr: { fontSize: 34, textAlign: 'center', lineHeight: 62, writingDirection: 'rtl' },
  howMany: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timesPill: {
    paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999,
    backgroundColor: EMBER.gold,
  },
  timesTxt: { color: '#140E0A', fontSize: 15, fontWeight: '800' },
  howManyTxt: { fontSize: 13, fontWeight: '600' },
  progressTrack: {
    alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 4,
  },
  progressFill: { height: 6, borderRadius: 3 },

  laps: { fontSize: 13.5, fontWeight: '800', textAlign: 'center', lineHeight: 18 },
  hint: { fontSize: 11.5, textAlign: 'center', lineHeight: 16 },

  tools: { flexDirection: 'row', gap: 8 },
  tool: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 46, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 999,
    backgroundColor: EMBER.card, borderWidth: 1, borderColor: EMBER.border, overflow: 'hidden',
  },
  toolText: { fontSize: 12.5, fontWeight: '700', lineHeight: 17 },

  listHead: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  listTitle: { fontSize: 17, fontWeight: '800' },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: EMBER.card2, borderWidth: 1, borderColor: EMBER.border,
  },
  editText: { fontSize: 12.5, fontWeight: '700', lineHeight: 17 },

  list: { padding: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.1)' },
  rowDot: { width: 8, height: 8, borderRadius: 4 },
  rowText: { flex: 1, fontSize: 17, textAlign: 'left', lineHeight: 30 },
  rowCount: { fontSize: 12.5, fontWeight: '700' },
})
