import React, { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { CoverScrollPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { SurfaceCard, SectionHeading, SegmentedControl } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import {
  useDaily, SUGGESTIONS, LEVELS, LEVEL_LABEL, tasksForLevel, taskFrom,
  type DailyTask, type Suggestion, type TaskKind,
} from '@/store/daily'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** What the app holds, grouped the way someone thinks about their day. */
const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'الصلاة', keys: ['prayers', 'fajr-jamaah', 'sunnah-prayers', 'qiyam'] },
  { title: 'القرآن', keys: ['wird', 'memorize', 'tafsir-ayah', 'mulk', 'kahf'] },
  {
    title: 'الأذكار والتسبيح',
    keys: ['morning', 'evening', 'istighfar', 'salawat', 'tahlil', 'hawqala', 'subhan', 'dua'],
  },
  { title: 'العلم والقراءة', keys: ['hadith', 'names', 'mybook'] },
  { title: 'عبادات وأخلاق', keys: ['fasting', 'sadaqah', 'gaze'] },
]
const GROUPED = new Set(GROUPS.flatMap((g) => g.keys))
const OTHER = SUGGESTIONS.filter((x) => !GROUPED.has(x.key)).map((x) => x.key)
const ALL_GROUPS = OTHER.length ? [...GROUPS, { title: 'أخرى', keys: OTHER }] : GROUPS

/** The amounts offered for a dhikr counted on the beads. */
const AMOUNTS = [33, 100, 300, 1000]

const STEPS = ['اختار من التطبيق', 'ضيف من عندك', 'راجع وردك']

interface Own {
  id: string
  label: string
  kind: TaskKind
  target: number
}

/**
 * «اعمل وردك» — the day's list built step by step.
 *
 * First what the app itself can hold and lead to, grouped; then anything the
 * reader wants that no catalogue of ours has; then the whole wird read back
 * once before it is kept. The home page tracks it every day from then on.
 */
export default function BuildWirdScreen() {
  const router = useRouter()
  const { colors, radius } = useTokens()
  const { tasks, setWird } = useDaily()

  const [step, setStep] = useState(0)
  /** Picked suggestions, by key, with the amount for the counted ones. */
  const [picked, setPicked] = useState<Record<string, number>>(() =>
    Object.fromEntries(tasks.filter((t) => t.builtin).map((t) => [t.id, t.target]))
  )
  const [own, setOwn] = useState<Own[]>(() =>
    tasks.filter((t) => !t.builtin).map((t) => ({ id: t.id, label: t.label, kind: t.kind, target: t.target }))
  )

  const byKey = useMemo(() => new Map(SUGGESTIONS.map((x) => [x.key, x])), [])
  const pickedCount = Object.keys(picked).length
  const total = pickedCount + own.length

  const toggle = (sug: Suggestion) =>
    setPicked((p) => {
      if (sug.key in p) {
        const { [sug.key]: _gone, ...rest } = p
        return rest
      }
      return { ...p, [sug.key]: sug.target }
    })

  const fromLevel = (level: (typeof LEVELS)[number]) =>
    setPicked(Object.fromEntries(tasksForLevel(level).map((t) => [t.id, t.target])))

  /** The list as it will be kept: the app's rows in their group order, then the reader's own. */
  const build = (): DailyTask[] => {
    const mine: DailyTask[] = []
    for (const g of ALL_GROUPS) {
      for (const key of g.keys) {
        if (!(key in picked)) continue
        const sug = byKey.get(key)
        if (!sug) continue
        // A row already on the list keeps its own wording.
        const existing = tasks.find((t) => t.id === key)
        mine.push({ ...(existing ?? taskFrom(sug)), target: picked[key] })
      }
    }
    for (const o of own) {
      const existing = tasks.find((t) => t.id === o.id)
      mine.push({ ...(existing ?? {}), id: o.id, label: o.label, kind: o.kind, target: o.target })
    }
    return mine
  }

  const save = () => {
    if (!total) {
      showAlert('وردك فاضي', 'اختار حاجة واحدة على الأقل من التطبيق أو من عندك.')
      return
    }
    setWird(build())
    showAlert('وردك جاهز', 'هتلاقيه في الصفحة الرئيسية، وهنتابع معاك كل يوم اللي عملته.', [
      { text: 'تمام', onPress: () => router.back() },
    ])
  }

  return (
    <CoverScrollPage
      cover={COVER}
      title="اعمل وردك"
      meta={`خطوة ${toArabicNum(step + 1)} من ${toArabicNum(STEPS.length)} · ${STEPS[step]}`}
    >
      <Steps step={step} onStep={setStep} />

      {step === 0 ? (
        <View>
          <SectionHeading title="ابدأ بقائمة جاهزة" meta="اختياري" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {LEVELS.map((lv) => (
              <PressableScale key={lv} onPress={() => fromLevel(lv)} haptic="Light" scaleTo={0.95}>
                <View style={[s.chip, { borderColor: alpha(colors.primary, 0.4), borderRadius: radius.full, backgroundColor: alpha(colors.primary, 0.1) }]}>
                  <Text style={[s.chipTxt, { color: colors.primary }]}>{LEVEL_LABEL[lv]}</Text>
                </View>
              </PressableScale>
            ))}
          </ScrollView>

          {ALL_GROUPS.map((g) => (
            <View key={g.title}>
              <SectionHeading title={g.title} />
              <SurfaceCard padding={0}>
                {g.keys.map((key, i) => {
                  const sug = byKey.get(key)
                  if (!sug) return null
                  const on = key in picked
                  return (
                    <View key={key}>
                      {i > 0 ? <View style={[s.rule, { backgroundColor: colors.separator }]} /> : null}
                      <PressableScale onPress={() => toggle(sug)} haptic="Light" scaleTo={0.985}>
                        <View style={s.row}>
                          <RowIcon name={sug.icon} on={on} />
                          <View style={s.flex}>
                            <Text style={[s.label, { color: colors.textPrimary }]}>{sug.label}</Text>
                            {sug.note ? (
                              <Text style={[s.note, { color: colors.textSecondary }]} numberOfLines={2}>{sug.note}</Text>
                            ) : null}
                          </View>
                          <Tick on={on} />
                        </View>
                      </PressableScale>
                      {on && sug.link === 'tasbih' ? (
                        <View style={s.amounts}>
                          {AMOUNTS.map((n) => {
                            const sel = picked[key] === n
                            return (
                              <PressableScale key={n} onPress={() => setPicked((p) => ({ ...p, [key]: n }))} haptic="Light" scaleTo={0.92}>
                                <View style={[s.amount, { borderRadius: radius.sm, borderColor: sel ? colors.primary : colors.border, backgroundColor: sel ? colors.primary : 'transparent' }]}>
                                  <Text style={[s.amountTxt, { color: sel ? colors.textOnPrimary : colors.textPrimary }]}>{toArabicNum(n)}</Text>
                                </View>
                              </PressableScale>
                            )
                          })}
                        </View>
                      ) : null}
                    </View>
                  )
                })}
              </SurfaceCard>
            </View>
          ))}
        </View>
      ) : null}

      {step === 1 ? <OwnStep own={own} setOwn={setOwn} /> : null}

      {step === 2 ? (
        <View>
          <SectionHeading title="وردك كل يوم" meta={`${toArabicNum(total)} حاجة`} />
          <SurfaceCard padding={0}>
            {total === 0 ? (
              <Text style={[s.empty, { color: colors.textSecondary }]}>لسه مختارتش حاجة.</Text>
            ) : (
              build().map((t, i) => (
                <View key={t.id}>
                  {i > 0 ? <View style={[s.rule, { backgroundColor: colors.separator }]} /> : null}
                  <View style={s.row}>
                    <RowIcon name={t.icon ?? 'check'} on />
                    <Text style={[s.label, s.flex, { color: colors.textPrimary }]}>{t.label}</Text>
                    {t.kind === 'count' ? (
                      <Text style={[s.target, { color: colors.secondary }]}>× {toArabicNum(t.target)}</Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </SurfaceCard>
          <Text style={[s.hint, { color: colors.textSecondary }]}>
            هيظهرلك في الصفحة الرئيسية كل يوم، تعلّم على اللي عملته، وتشوف أيامك كلها في «إحصاءاتك».
          </Text>
        </View>
      ) : null}

      <View style={s.nav}>
        {step > 0 ? (
          <NavButton label="رجوع" onPress={() => setStep(step - 1)} />
        ) : <View style={s.flex} />}
        {step < STEPS.length - 1 ? (
          <NavButton primary label={step === 0 ? `التالي · ${toArabicNum(pickedCount)} مختار` : 'التالي'} onPress={() => setStep(step + 1)} />
        ) : (
          <NavButton primary label="احفظ وردي" onPress={save} />
        )}
      </View>
    </CoverScrollPage>
  )
}

/** Step 2: anything the reader wants that the app does not hold. */
function OwnStep({ own, setOwn }: { own: Own[]; setOwn: React.Dispatch<React.SetStateAction<Own[]>> }) {
  const { colors, radius } = useTokens()
  const [label, setLabel] = useState('')
  const [kind, setKind] = useState<TaskKind>('check')
  const [target, setTarget] = useState('10')

  const n = Math.max(1, Math.min(10000, Number(target.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))) || 0))
  const add = () => {
    const clean = label.trim()
    if (!clean) return
    setOwn((o) => [
      ...o,
      { id: 'task-' + Date.now().toString(36) + o.length, label: clean, kind, target: kind === 'count' ? n : 1 },
    ])
    setLabel('')
  }

  return (
    <View>
      <SectionHeading title="حاجة من عندك" />
      <SurfaceCard padding={14}>
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder="مثلًا: صلة رحم، قراءة صفحة من كتاب، ركعتين ضحى…"
          placeholderTextColor={colors.textSecondary}
          style={[s.input, { color: colors.textPrimary, borderColor: colors.border, borderRadius: radius.md }]}
          textAlign="right"
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <SegmentedControl
          segments={[
            { value: 'check' as const, label: 'مرة في اليوم' },
            { value: 'count' as const, label: 'بعدد' },
          ]}
          selected={kind}
          onSelect={setKind}
          style={s.kind}
        />
        {kind === 'count' ? (
          <View style={s.countRow}>
            <Text style={[s.note, { color: colors.textSecondary }]}>العدد كل يوم</Text>
            <TextInput
              value={target}
              onChangeText={setTarget}
              keyboardType="number-pad"
              style={[s.countInput, { color: colors.textPrimary, borderColor: colors.border, borderRadius: radius.sm }]}
              textAlign="center"
            />
          </View>
        ) : null}
        <PressableScale onPress={add} haptic="Light" scaleTo={0.96} disabled={!label.trim()}>
          <View style={[s.addBtn, { borderRadius: radius.md, backgroundColor: label.trim() ? colors.primary : colors.border }]}>
            <Icon name="plus" size={16} color={colors.textOnPrimary} />
            <Text style={[s.addTxt, { color: colors.textOnPrimary }]}>ضيف</Text>
          </View>
        </PressableScale>
      </SurfaceCard>

      {own.length ? (
        <>
          <SectionHeading title="اللي ضفته" meta={toArabicNum(own.length)} />
          <SurfaceCard padding={0}>
            {own.map((o, i) => (
              <View key={o.id}>
                {i > 0 ? <View style={[s.rule, { backgroundColor: colors.separator }]} /> : null}
                <View style={s.row}>
                  <RowIcon name="edit" on />
                  <Text style={[s.label, s.flex, { color: colors.textPrimary }]}>{o.label}</Text>
                  {o.kind === 'count' ? (
                    <Text style={[s.target, { color: colors.secondary }]}>× {toArabicNum(o.target)}</Text>
                  ) : null}
                  <PressableScale onPress={() => setOwn((all) => all.filter((x) => x.id !== o.id))} haptic="Medium" scaleTo={0.85}>
                    <View style={s.remove}>
                      <Icon name="trash" size={16} color={colors.error} />
                    </View>
                  </PressableScale>
                </View>
              </View>
            ))}
          </SurfaceCard>
        </>
      ) : (
        <Text style={[s.hint, { color: colors.textSecondary }]}>
          الخطوة دي اختيارية — لو كل اللي عايزه موجود في التطبيق، دوس «التالي».
        </Text>
      )}
    </View>
  )
}

function Steps({ step, onStep }: { step: number; onStep: (n: number) => void }) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.steps}>
      {STEPS.map((label, i) => {
        const on = i <= step
        return (
          <PressableScale key={label} onPress={() => onStep(i)} haptic="Light" scaleTo={0.96} style={s.flex}>
            <View style={s.stepItem}>
              <View style={[s.stepBar, { borderRadius: radius.full, backgroundColor: on ? colors.primary : alpha(colors.textSecondary, 0.2) }]} />
              <Text style={[s.stepTxt, { color: i === step ? colors.primary : colors.textSecondary }]} numberOfLines={1}>{label}</Text>
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

function RowIcon({ name, on }: { name: IconName; on: boolean }) {
  const { colors, radius } = useTokens()
  return (
    <View style={[s.icon, { borderRadius: radius.md, backgroundColor: alpha(colors.primary, on ? 0.16 : 0.07) }]}>
      <Icon name={name} size={18} color={on ? colors.primary : colors.textSecondary} />
    </View>
  )
}

function Tick({ on }: { on: boolean }) {
  const { colors } = useTokens()
  return (
    <View style={[s.tick, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent' }]}>
      {on ? <Icon name="check" size={13} color={colors.textOnPrimary} /> : null}
    </View>
  )
}

function NavButton({ label, onPress, primary = false }: { label: string; onPress: () => void; primary?: boolean }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic={primary ? 'Medium' : 'Light'} scaleTo={0.96} style={primary ? s.navMain : undefined}>
      <View
        style={[
          s.navBtn,
          {
            borderRadius: radius.lg,
            backgroundColor: primary ? colors.primary : alpha(colors.textSecondary, 0.12),
          },
        ]}
      >
        <Text style={[s.navTxt, { color: primary ? colors.textOnPrimary : colors.textPrimary }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  steps: { flexDirection: 'row', gap: 8, marginTop: 4 },
  stepItem: { gap: 6 },
  stepBar: { height: 4 },
  stepTxt: { fontSize: 11.5, fontWeight: '700', textAlign: 'left' },

  chips: { gap: 8, paddingHorizontal: 2 },
  chip: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  chipTxt: { fontSize: 13, fontWeight: '700' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  icon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14.5, fontWeight: '700', textAlign: 'left' },
  note: { fontSize: 11.5, marginTop: 2, lineHeight: 17, textAlign: 'left' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  target: { fontSize: 13, fontWeight: '800' },

  amounts: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 12, marginStart: 50 },
  amount: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  amountTxt: { fontSize: 13, fontWeight: '700' },

  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14.5 },
  kind: { marginTop: 12 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  countInput: { borderWidth: 1, width: 90, paddingVertical: 6, fontSize: 15, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, marginTop: 14 },
  addTxt: { fontSize: 14, fontWeight: '800' },
  remove: { padding: 4 },

  empty: { padding: 18, textAlign: 'center', fontSize: 13 },
  hint: { fontSize: 12.5, lineHeight: 20, marginTop: 12, paddingHorizontal: 4, textAlign: 'left' },

  nav: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24 },
  navMain: { flex: 1 },
  navBtn: { paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center' },
  navTxt: { fontSize: 15, fontWeight: '800' },
})
