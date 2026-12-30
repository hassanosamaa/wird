import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import { useTasbih } from '@/store/tasbih'
import { useTasbihAuto } from '@/store/tasbihAuto'
import { askBubbleOnce } from '@/tasbihBubble'
import { EMBER, EmberCard, emberSheet } from '@/components/EmberTheme'
import { Icon } from '@/components/Icons'
import { CoverScrollPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { TasbihStage, StageButton } from '@/components/TasbihStage'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'

/** The counts offered when starting. */
const COUNTS = [33, 99, 1000]

const TASBIH_COVER = require('../../assets/tasbih-cover.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Reads Arabic-Indic as well as Western digits, so either keyboard works. */
function parseCount(s: string): number {
  const western = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  const n = parseInt(western.replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

/**
 * The quick beads: say what you will repeat and how many times, then count.
 * Counted on the same beads as the tasbih page, so today's total is one total.
 */
export default function QuickTasbihScreen() {
  const { typography } = useTokens()
  const adhkar = useTasbih((s) => s.adhkar)
  const hapticsOn = useTasbih((s) => s.haptics)

  const [text, setText] = useState('')
  const [target, setTarget] = useState('33')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [session, setSession] = useState(0)

  const active = adhkar.find((d) => d.id === activeId) ?? null
  // Put down mid-count: offered, once, the beads outside the app.
  useEffect(() => () => askBubbleOnce(), [])
  // What was counted on the beads outside the app belongs to this sitting too.
  useEffect(() => useTasbihAuto.subscribe((st, was) => {
    if (st.back && st.back !== was.back && st.back.id === activeId) setSession((n) => n + st.back!.by)
  }), [activeId])
  const goal = active?.target ?? 0
  const reached = goal > 0 && session >= goal

  const start = () => {
    const clean = text.trim()
    const n = Math.max(1, Math.min(10000, parseCount(target) || 33))
    if (!clean) return
    const store = useTasbih.getState()
    let found = store.adhkar.find((d) => d.text.trim() === clean)
    if (!found) {
      store.addDhikr(clean, n)
      found = useTasbih.getState().adhkar.find((d) => d.text.trim() === clean)
    } else if (found.target !== n) {
      store.updateDhikr(found.id, { target: n })
    }
    if (!found) return
    store.setActive(found.id)
    setActiveId(found.id)
    setSession(0)
  }

  const tap = () => {
    if (!active) return
    useTasbih.getState().increment(active.id)
    const next = session + 1
    setSession(next)
    if (!hapticsOn) return
    if (next === goal) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
  }

  if (active) {
    return (
      // On the tasbih picture, the same as the main beads.
      <ThemeScope mode="dark">
        <TasbihStage
          text={active.text}
          count={session}
          goal={goal}
          done={reached}
          onTap={tap}
          footer={
            <View style={s.actions}>
              <StageButton
                icon="plus"
                label="ذكر جديد"
                onPress={() => { setActiveId(null); setText(''); setTarget('33') }}
              />
            </View>
          }
        />
      </ThemeScope>
    )
  }

  const ready = text.trim().length > 0 && parseCount(target) > 0

  return (
    <ThemeScope mode={EMBER.dark ? 'dark' : 'light'}>
      {/* The hero look of the other pages: the beads across the top, the title on them. */}
      <CoverScrollPage
        cover={TASBIH_COVER}
        title="السبحة"
        meta={adhkar.length ? `اكتب ذكرك أو اختار من أذكارك · ${toArabicNum(adhkar.length)} ذكر` : 'اكتب هتقول إيه وكام مرة، وابدأ'}
      >
        <View style={s.formBody}>
          <EmberCard style={s.form}>
            <Text style={[s.fieldLabel, { color: EMBER.gold }]}>هتقول إيه؟</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="مثلًا: سبحان الله وبحمده"
              placeholderTextColor={EMBER.faint}
              style={[s.input, { color: EMBER.text }]}
              textAlign="right"
              multiline
            />

            <Text style={[s.fieldLabel, { color: EMBER.gold, marginTop: 12 }]}>كام مرة؟</Text>
            {/* The three usual counts as small pills, and the start beside them. */}
            <View style={s.countRow}>
              <View style={s.chips}>
                {COUNTS.map((n) => {
                  const on = parseCount(target) === n
                  return (
                    <PressableScale key={n} onPress={() => setTarget(String(n))} haptic="Light" scaleTo={0.93}>
                      <View style={[s.chip, on && s.chipOn]}>
                        <Text style={[s.chipTxt, { color: on ? EMBER.onGold : EMBER.text }]}>{toArabicNum(n)}</Text>
                      </View>
                    </PressableScale>
                  )
                })}
              </View>
              <PressableScale onPress={() => { if (ready) start() }} haptic="Medium" scaleTo={0.94} disabled={!ready}>
                <View style={[s.startBtn, { opacity: ready ? 1 : 0.45 }]}>
                  <Icon name="play" size={13} color={EMBER.onGold} />
                  <Text style={[s.startTxt, { color: EMBER.onGold }]}>ابدأ</Text>
                </View>
              </PressableScale>
            </View>
          </EmberCard>

          {adhkar.length ? (
            <View style={s.recent}>
              <Text style={[s.recentTitle, { color: EMBER.text }]}>أو اختار من أذكارك</Text>
              <EmberCard style={s.recentList}>
                {adhkar.map((d, i) => (
                  <PressableScale
                    key={d.id}
                    onPress={() => { setText(d.text); setTarget(String(d.target)) }}
                    haptic="Light"
                    scaleTo={0.98}
                  >
                    <View style={[s.recentRow, i > 0 && s.recentRule, text.trim() === d.text.trim() && { backgroundColor: EMBER.goldSoft }]}>
                      <Text
                        style={[s.recentText, { color: EMBER.text, fontFamily: typography.arabicQuran }]}
                      >
                        {d.text}
                      </Text>
                      <View style={s.recentTimes}>
                        <Text style={[s.recentTimesTxt, { color: EMBER.gold }]}>× {toArabicNum(d.target)}</Text>
                      </View>
                    </View>
                  </PressableScale>
                ))}
              </EmberCard>
            </View>
          ) : null}
        </View>
      </CoverScrollPage>
    </ThemeScope>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  flex: { flex: 1 },

  hero: { alignItems: 'center', paddingTop: 6, paddingBottom: 6 },
  heroBadge: {
    width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center',
    backgroundColor: E.wash2, borderWidth: 1, borderColor: E.border,
    marginBottom: 14,
  },
  title: { fontSize: 30, fontWeight: '800' },
  lead: { fontSize: 13.5, marginTop: 6 },

  formBody: { gap: 14 },
  form: { paddingVertical: 14, paddingHorizontal: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '800', textAlign: 'left', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: E.border, borderRadius: 14,
    backgroundColor: E.field,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, minHeight: 42, maxHeight: 96,
    writingDirection: 'rtl',
  },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: {
    height: 32, minWidth: 44, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: E.card2, borderWidth: 1, borderColor: E.border,
  },
  chipOn: { backgroundColor: E.gold, borderColor: E.gold },
  chipTxt: { fontSize: 14, fontWeight: '800' },
  startBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: E.gold,
  },
  startTxt: { fontSize: 14.5, fontWeight: '800' },

  recent: { gap: 12, marginTop: 6 },
  recentTitle: { fontSize: 17, fontWeight: '800', textAlign: 'left' },
  recentList: { padding: 0 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  recentRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: E.rule },
  recentText: { flex: 1, fontSize: 17, lineHeight: 30, textAlign: 'left' },
  recentTimes: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: E.goldSoft },
  recentTimesTxt: { fontSize: 12.5, fontWeight: '800' },

  counterBody: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 120, gap: 14, alignItems: 'stretch' },
  sayCard: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  sayLabel: { fontSize: 12.5, fontWeight: '700', alignSelf: 'flex-start' },
  dhikr: { fontSize: 32, lineHeight: 58, textAlign: 'center', writingDirection: 'rtl' },
  howMany: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timesPill: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: E.gold },
  timesTxt: { color: E.onGold, fontSize: 15, fontWeight: '800' },
  howManyTxt: { fontSize: 13, fontWeight: '600' },
  progressTrack: {
    alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden',
    backgroundColor: E.wash, marginTop: 4,
  },
  progressFill: { height: 6, borderRadius: 3 },
  hint: { fontSize: 11.5, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
}))
