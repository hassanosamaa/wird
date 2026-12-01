import React, { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import { useTasbih } from '@/store/tasbih'
import { EMBER, EmberScreen, EmberCard, EmberButton, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { TasbihStage, StageButton } from '@/components/TasbihStage'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'

/** The counts offered when starting. */
const COUNTS = [33, 99, 1000]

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
    <EmberScreen>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.formBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.hero}>
            <View style={s.heroBadge}>
              <Icon name="beads" size={30} color={EMBER.text} />
            </View>
            <Text style={[s.title, { color: EMBER.text }]}>السبحة</Text>
            <Text style={[s.lead, { color: EMBER.muted }]}>اكتب هتقول إيه وكام مرة، وابدأ</Text>
          </View>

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

            <Text style={[s.fieldLabel, { color: EMBER.gold, marginTop: 16 }]}>كام مرة؟</Text>
            {/* Three counts to choose from — the ones dhikr is usually said in. */}
            <View style={s.countRow}>
              {COUNTS.map((n) => {
                const on = parseCount(target) === n
                return (
                  <PressableScale key={n} onPress={() => setTarget(String(n))} haptic="Light" scaleTo={0.95} style={s.flex}>
                    <View style={[s.chip, s.countChip, on && s.chipOn]}>
                      <Text style={[s.countChipTxt, { color: on ? EMBER.onGold : EMBER.text }]}>{toArabicNum(n)}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </EmberCard>

          <View style={{ opacity: ready ? 1 : 0.5 }}>
            <EmberButton label="ابدأ" icon="play" onPress={() => { if (ready) start() }} kind="gold" />
          </View>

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
        </ScrollView>
      </KeyboardAvoidingView>
    </EmberScreen>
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

  formBody: { paddingHorizontal: 18, paddingBottom: 120, gap: 16 },
  form: { paddingVertical: 20 },
  fieldLabel: { fontSize: 13.5, fontWeight: '800', textAlign: 'left', marginBottom: 10 },
  input: {
    borderWidth: 1, borderColor: E.border, borderRadius: 18,
    backgroundColor: E.field,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 18, minHeight: 52,
    writingDirection: 'rtl',
  },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countInput: { flex: 1, fontSize: 22, fontWeight: '800' },
  chip: {
    paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999,
    backgroundColor: E.card2, borderWidth: 1, borderColor: E.border,
  },
  countChip: { paddingVertical: 14, alignItems: 'center' },
  countChipTxt: { fontSize: 18, fontWeight: '800' },
  chipOn: { backgroundColor: E.gold, borderColor: E.gold },
  chipTxt: { fontSize: 13.5, fontWeight: '800' },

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
