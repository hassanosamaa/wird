import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { EMBER, EmberScreen, EmberCard, EmberShine, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { TasbihStage, StageButton, StageCounts } from '@/components/TasbihStage'
import { DhikrEditor } from '@/components/DhikrEditor'
import { useTasbih } from '@/store/tasbih'
import { useShallow } from 'zustand/react/shallow'
import { askBubbleOnce, canBubble, turnBubbleOn } from '@/tasbihBubble'

/** The counts a dhikr can be set to, here and on the quick beads. */
const TARGETS = [33, 99, 1000]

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
    haptics, setHaptics, updateDhikr,
  } = useTasbih(useShallow((s) => ({ adhkar: s.adhkar, activeId: s.activeId, setActive: s.setActive, todayCounts: s.todayCounts, increment: s.increment, undo: s.undo, haptics: s.haptics, setHaptics: s.setHaptics, updateDhikr: s.updateDhikr, counts: s.counts, day: s.day })))

  /*
   * Arriving from the day's list, which named the dhikr it meant.
   *
   * Applied once. Choosing something else from the list below has to stick:
   * re-selecting on every render would snap the beads back to whatever the
   * link asked for and make the list underneath unusable.
   */
  const { dhikr, target } = useLocalSearchParams<{ dhikr?: string; target?: string }>()
  const fromWird = typeof dhikr === 'string' && !!dhikr
  const applied = useRef<string | null>(null)
  useEffect(() => {
    if (typeof dhikr !== 'string' || !dhikr) return
    if (applied.current === dhikr) return
    applied.current = dhikr
    if (adhkar.some((d) => d.id === dhikr)) {
      setActive(dhikr)
      // The count the wird asks for («استغفار ١٠٠٠»), so the beads and the
      // wird row agree on what "done" is.
      const n = Number(target)
      const current = adhkar.find((d) => d.id === dhikr)
      if (n > 0 && current && current.target !== n) updateDhikr(dhikr, { target: n })
    }
  }, [dhikr, target, adhkar, setActive, updateDhikr])

  /*
   * Read as a value, not through the store's getter.
   *
   * `countOf` keeps the same identity however much is counted, so anything
   * worked out from it and remembered would never be worked out again — the
   * day's total would have sat at whatever it was on the first render.
   */
  const counts = todayCounts()

  const [editing, setEditing] = useState(false)
  const float = useTasbih((s) => s.float)
  // Put down mid-count: offered, once, the beads outside the app.
  useEffect(() => () => askBubbleOnce(), [])

  const active = adhkar.find((d) => d.id === activeId) ?? adhkar[0]
  const count = active ? (counts[active.id] ?? 0) : 0

  const perLap = active ? lapSize(active.target) : 33
  const reached = active ? count >= active.target : false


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


  /** The list of adhkar, opened from the stage when choosing another. */
  const [listOpen, setListOpen] = useState(false)

  // Nothing to count yet: say so, with the way to add one.
  if (!active) {
    return (
      <ThemeScope mode={EMBER.dark ? 'dark' : 'light'}>
      <EmberScreen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
          <EmberCard>
            <Text style={[s.empty, { color: EMBER.muted }]}>
              مفيش أذكار في قايمتك. دوس «تعديل» وضيف أول ذكر.
            </Text>
          </EmberCard>
          <PressableScale onPress={() => setEditing(true)} haptic="Light" scaleTo={0.95}>
            <View style={s.editBtn}>
              <Icon name="edit" size={13} color={EMBER.text} />
              <Text style={[s.editText, { color: EMBER.text }]}>تعديل</Text>
            </View>
          </PressableScale>
        </ScrollView>
        <DhikrEditor visible={editing} onClose={() => setEditing(false)} />
      </EmberScreen>
      </ThemeScope>
    )
  }

  return (
    // The stage is the picture (dark whatever the app's look); the beads
    // read the dark tokens on it.
    <ThemeScope mode="dark">
      <TasbihStage
        text={active.text}
        count={count}
        goal={active.target}
        done={reached}
        onTap={tell}
        footer={
          <>
            {/* How many — not when the wird opened it: the wird says how many. */}
            {fromWird ? null : (
              <StageCounts value={active.target} options={TARGETS} onPick={(n) => updateDhikr(active.id, { target: n })} />
            )}
            {/* Undo and haptics. No reset: one stray tap would wipe the day's
                count, and undo takes back a bead at a time. */}
            <View style={s.tools}>
              <StageButton icon="arrow" label="تراجع" onPress={() => undo(active.id)} />
              <StageButton
                icon={haptics ? 'volume' : 'x'}
                label={haptics ? 'اهتزاز' : 'بدون اهتزاز'}
                active={haptics}
                onPress={() => setHaptics(!haptics)}
              />
              {/* The beads outside the app once it is left mid-count (build 25 on). */}
              {canBubble() ? (
                <StageButton
                  icon="beads"
                  label="بره التطبيق"
                  active={float === 'on'}
                  onPress={() => (float === 'on' ? useTasbih.getState().setFloat('off') : turnBubbleOn())}
                />
              ) : null}
              {/* The other adhkar — not from the wird, which opened this one. */}
              {fromWird ? null : (
                <StageButton icon="beads" label="أذكارك" onPress={() => setListOpen(true)} />
              )}
            </View>
          </>
        }
      />

      {/* ── The list, in a sheet over the stage ─────────────────────────── */}
      <Modal visible={listOpen} transparent animationType="fade" onRequestClose={() => setListOpen(false)} statusBarTranslucent>
        <Pressable style={s.sheetOverlay} onPress={() => setListOpen(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <View style={s.listHead}>
              <Text style={[s.listTitle, { color: '#FFFFFF' }]}>أذكارك</Text>
              <View style={s.flex} />
              <PressableScale onPress={() => { setListOpen(false); setEditing(true) }} haptic="Light" scaleTo={0.95}>
                <View style={s.sheetEdit}>
                  <Icon name="edit" size={13} color="#FFFFFF" />
                  <Text style={[s.editText, { color: '#FFFFFF' }]}>تعديل</Text>
                </View>
              </PressableScale>
            </View>
            <ScrollView style={s.sheetList} showsVerticalScrollIndicator={false}>
              {adhkar.map((dhikr, index) => {
                const done = counts[dhikr.id] ?? 0
                const isActive = dhikr.id === active.id
                const finished = done >= dhikr.target
                return (
                  <PressableScale
                    key={dhikr.id}
                    onPress={() => { setActive(dhikr.id); setListOpen(false) }}
                    haptic="Light"
                    scaleTo={0.98}
                  >
                    <View style={[s.row, index > 0 && s.sheetRule, isActive && s.sheetRowOn]}>
                      <View style={[s.rowDot, { backgroundColor: finished ? '#7BD88F' : isActive ? '#E8D9B0' : 'rgba(255,255,255,0.3)' }]} />
                      <Text
                        style={[s.rowText, { color: isActive ? '#E8D9B0' : '#FFFFFF', fontFamily: typography.arabicQuran }]}
                      >
                        {dhikr.text}
                      </Text>
                    </View>
                  </PressableScale>
                )
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <DhikrEditor visible={editing} onClose={() => setEditing(false)} />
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
        <Text style={[s.toolText, { color: active ? EMBER.gold : EMBER.muted }]}>
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 60, gap: 14 },

  empty: { fontSize: 13.5, textAlign: 'center', lineHeight: 22 },

  sayCard: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  sayLabel: { fontSize: 12.5, fontWeight: '700', alignSelf: 'flex-start' },
  dhikr: { fontSize: 34, textAlign: 'center', lineHeight: 62, writingDirection: 'rtl' },
  howMany: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timesPill: {
    paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999,
    backgroundColor: E.gold,
  },
  timesTxt: { color: E.onGold, fontSize: 15, fontWeight: '800' },
  howManyTxt: { fontSize: 13, fontWeight: '600' },
  progressTrack: {
    alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden',
    backgroundColor: E.wash, marginTop: 4,
  },
  progressFill: { height: 6, borderRadius: 3 },

  wirdDhikr: { fontSize: 30, lineHeight: 54, textAlign: 'center', writingDirection: 'rtl', marginTop: 4 },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: '#14110D', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 28, maxHeight: '70%',
    borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  sheetList: { marginTop: 10 },
  sheetRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  sheetRowOn: { backgroundColor: 'rgba(232,217,176,0.12)', borderRadius: 12 },
  sheetEdit: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  targets: { flexDirection: 'row', gap: 8, marginTop: 4 },
  target: { paddingVertical: 11, borderRadius: 999, alignItems: 'center', borderWidth: 1, borderColor: E.border, backgroundColor: E.card2 },
  targetTxt: { fontSize: 16, fontWeight: '800' },
  laps: { fontSize: 13.5, fontWeight: '800', textAlign: 'center', lineHeight: 18 },
  hint: { fontSize: 11.5, textAlign: 'center', lineHeight: 16 },

  tools: { flexDirection: 'row', gap: 8 },
  tool: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 46, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 999,
    backgroundColor: E.card, borderWidth: 1, borderColor: E.border, overflow: 'hidden',
  },
  toolText: { flexShrink: 1, fontSize: 12.5, fontWeight: '700', lineHeight: 17 },

  listHead: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  listTitle: { fontSize: 17, fontWeight: '800' },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: E.card2, borderWidth: 1, borderColor: E.border,
  },
  editText: { fontSize: 12.5, fontWeight: '700', lineHeight: 17 },

  list: { padding: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: E.rule },
  rowDot: { width: 8, height: 8, borderRadius: 4 },
  rowText: { flex: 1, fontSize: 17, textAlign: 'left', lineHeight: 30 },
  rowCount: { fontSize: 12.5, fontWeight: '700' },
}))
