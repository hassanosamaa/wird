import React, { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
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
import { useTasbih } from '@/store/tasbih'

const COVER = require('../../assets/wird-cover.jpg')

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** What the app holds, grouped the way someone thinks about their day. */
const GROUPS: { title: string; icon: IconName; keys: string[] }[] = [
  { title: 'الصلاة', icon: 'prayers', keys: ['prayers', 'fajr-jamaah', 'sunnah-prayers', 'qiyam'] },
  { title: 'القرآن', icon: 'mushaf', keys: ['wird', 'memorize', 'tajweed', 'tafsir-ayah', 'mulk', 'kahf'] },
  {
    title: 'الأذكار والتسبيح',
    icon: 'beads',
    keys: ['morning', 'evening', 'after-prayer', 'istighfar', 'salawat', 'tahlil', 'hawqala', 'subhan', 'dua'],
  },
  { title: 'العلم والقراءة', icon: 'book', keys: ['sunnah', 'hadith', 'names', 'seerah', 'sahaba', 'mybook', 'sciences'] },
  { title: 'عبادات وأخلاق', icon: 'heart', keys: ['fasting', 'sadaqah', 'gaze'] },
]
const GROUPED = new Set(GROUPS.flatMap((g) => g.keys))
const OTHER = SUGGESTIONS.filter((x) => !GROUPED.has(x.key)).map((x) => x.key)
const ALL_GROUPS = OTHER.length ? [...GROUPS, { title: 'أخرى', icon: 'plus' as IconName, keys: OTHER }] : GROUPS

/** The amounts offered for a dhikr counted on the beads. */
const AMOUNTS = [33, 99, 1000]
/** The most the beads count to (see `updateDhikr`). */
const MAX_AMOUNT = 10000

const STEPS = ['اختار', 'ضيف من عندك', 'راجع واحفظ']

interface Own {
  id: string
  label: string
  kind: TaskKind
  target: number
  /** Weekdays only, Sunday being 0; absent means every day. */
  onlyOn?: number[]
}

/** The week as it is read here: Saturday first. Values are JS weekdays. */
const WEEK: { day: number; label: string }[] = [
  { day: 6, label: 'السبت' },
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الإثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
  { day: 5, label: 'الجمعة' },
]

/** «السبت والإثنين» — the picked weekdays in week order. */
function daysText(onlyOn?: number[]) {
  if (!onlyOn?.length || onlyOn.length === 7) return 'كل يوم'
  const names = WEEK.filter((w) => onlyOn.includes(w.day)).map((w) => w.label)
  return names.length === 1 ? 'كل ' + names[0] : names.slice(0, -1).join('، ') + ' و' + names[names.length - 1]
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
  const insets = useSafeAreaInsets()

  const [step, setStep] = useState(0)
  /** Picked suggestions, by key, with the amount for the counted ones. */
  const [picked, setPicked] = useState<Record<string, number>>(() =>
    Object.fromEntries(tasks.filter((t) => t.builtin).map((t) => [t.id, t.target]))
  )
  const [own, setOwn] = useState<Own[]>(() =>
    tasks.filter((t) => !t.builtin).map((t) => ({ id: t.id, label: t.label, kind: t.kind, target: t.target, onlyOn: t.onlyOn }))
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
      mine.push({ ...(existing ?? {}), id: o.id, label: o.label, kind: o.kind, target: o.target, onlyOn: o.onlyOn })
    }
    return mine
  }

  const save = () => {
    if (!total) {
      showAlert('وردك فاضي', 'اختار حاجة واحدة على الأقل من التطبيق أو من عندك.')
      return
    }
    const wird = build()
    setWird(wird)
    // The beads count to what the wird asks: «استغفار ١٠٠٠» sets the
    // istighfar dhikr on the tasbih to 1000 too.
    const beads = useTasbih.getState()
    for (const t of wird) {
      if (t.link !== 'tasbih' || !t.linkArg) continue
      const d = beads.adhkar.find((x) => x.id === t.linkArg)
      if (d && t.target > 0 && d.target !== t.target) beads.updateDhikr(d.id, { target: t.target })
    }
    showAlert('وردك جاهز', 'هتلاقيه في الصفحة الرئيسية، وهنتابع معاك كل يوم اللي عملته.', [
      { text: 'تمام', onPress: () => router.back() },
    ])
  }

  return (
    <View style={s.flex}>
    <CoverScrollPage
      cover={COVER}
      title="اعمل وردك"
      meta={`خطوة ${toArabicNum(step + 1)} من ${toArabicNum(STEPS.length)} · ${STEPS[step]}`}
      pinned={<Steps step={step} onStep={setStep} />}
    >

      {step === 0 ? (
        <View>
          {/* Ready-made lists, as cards: one tap fills the picks below. */}
          <SectionHeading title="ابدأ بقائمة جاهزة" meta="اختياري" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.levels}>
            {LEVELS.map((lv, i) => {
              const keys = tasksForLevel(lv).map((x) => x.id)
              const on = keys.length === pickedCount && keys.every((k) => k in picked)
              return (
                <PressableScale key={lv} onPress={() => fromLevel(lv)} haptic="Light" scaleTo={0.95}>
                  <View
                    style={[
                      s.level,
                      {
                        borderRadius: radius.lg,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? alpha(colors.primary, 0.16) : alpha(colors.textSecondary, 0.06),
                      },
                    ]}
                  >
                    <View style={s.levelTop}>
                      <Text style={[s.levelStep, { color: on ? colors.primary : colors.textSecondary }]}>{toArabicNum(i + 1)}</Text>
                      {on ? <Icon name="check" size={14} color={colors.primary} /> : null}
                    </View>
                    <Text style={[s.levelName, { color: on ? colors.primary : colors.textPrimary }]}>{LEVEL_LABEL[lv]}</Text>
                    <Text style={[s.levelCount, { color: colors.textSecondary }]}>{toArabicNum(keys.length)} حاجات</Text>
                  </View>
                </PressableScale>
              )
            })}
          </ScrollView>

          {ALL_GROUPS.map((g) => {
            const chosen = g.keys.filter((k) => k in picked).length
            return (
              <View key={g.title} style={s.group}>
                <View style={s.groupHead}>
                  <View style={[s.groupIcon, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.md }]}>
                    <Icon name={g.icon} size={16} color={colors.primary} />
                  </View>
                  <Text style={[s.groupTitle, { color: colors.textPrimary }]}>{g.title}</Text>
                  {chosen ? (
                    <View style={[s.groupBadge, { backgroundColor: colors.primary }]}>
                      <Text style={[s.groupBadgeTxt, { color: colors.textOnPrimary }]}>{toArabicNum(chosen)}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={s.cards}>
                  {g.keys.map((key) => {
                    const sug = byKey.get(key)
                    if (!sug) return null
                    const on = key in picked
                    return (
                      <PressableScale key={key} onPress={() => toggle(sug)} haptic="Light" scaleTo={0.985}>
                        <View
                          style={[
                            s.pick,
                            {
                              borderRadius: radius.lg,
                              borderColor: on ? alpha(colors.primary, 0.7) : colors.border,
                              backgroundColor: on ? alpha(colors.primary, 0.12) : alpha(colors.textSecondary, 0.05),
                            },
                          ]}
                        >
                          <View style={s.row}>
                            <RowIcon name={sug.icon} on={on} />
                            <View style={s.flex}>
                              <Text style={[s.label, { color: colors.textPrimary }]}>{sug.label}</Text>
                              {sug.note ? (
                                <Text style={[s.note, { color: colors.textSecondary }]}>{sug.note}</Text>
                              ) : null}
                            </View>
                            <Tick on={on} />
                          </View>
                          {on && sug.link === 'tasbih' ? (
                            <View style={s.amounts}>
                              <Text style={[s.amountLabel, { color: colors.textSecondary }]}>كام مرة؟</Text>
                              <AmountPick value={picked[key]} onPick={(n) => setPicked((p) => ({ ...p, [key]: n }))} />
                            </View>
                          ) : null}
                        </View>
                      </PressableScale>
                    )
                  })}
                </View>
              </View>
            )
          })}
        </View>
      ) : null}

      {step === 1 ? <OwnStep own={own} setOwn={setOwn} /> : null}

      {step === 2 ? (
        <View>
          {/* The whole wird at a glance before it is kept. */}
          <LinearGradient
            colors={[alpha(colors.primary, 0.28), alpha(colors.primary, 0.08)]}
            style={[s.summary, { borderRadius: radius.xl, borderColor: alpha(colors.primary, 0.45) }]}
          >
            <Text style={[s.summaryNum, { color: colors.primary }]}>{toArabicNum(total)}</Text>
            <View style={s.flex}>
              <Text style={[s.summaryTitle, { color: colors.textPrimary }]}>وردك كل يوم</Text>
              <Text style={[s.summarySub, { color: colors.textSecondary }]}>
                {`${toArabicNum(pickedCount)} من التطبيق · ${toArabicNum(own.length)} من عندك`}
              </Text>
            </View>
          </LinearGradient>

          {total === 0 ? (
            <Text style={[s.empty, { color: colors.textSecondary }]}>لسه مختارتش حاجة — ارجع للخطوة الأولى.</Text>
          ) : (
            <View style={s.cards}>
              {build().map((t) => (
                <View
                  key={t.id}
                  style={[s.pick, { borderRadius: radius.lg, borderColor: colors.border, backgroundColor: alpha(colors.textSecondary, 0.05) }]}
                >
                  <View style={s.row}>
                    <RowIcon name={t.icon ?? 'edit'} on />
                    <View style={s.flex}>
                      <Text style={[s.label, { color: colors.textPrimary }]}>{t.label}</Text>
                      <Text style={[s.note, { color: colors.textSecondary }]}>{daysText(t.onlyOn)}</Text>
                    </View>
                    {t.kind === 'count' ? (
                      <View style={[s.countPill, { backgroundColor: alpha(colors.secondary, 0.16), borderRadius: radius.full }]}>
                        <Text style={[s.target, { color: colors.secondary }]}>× {toArabicNum(t.target)}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}
          <Text style={[s.hint, { color: colors.textSecondary }]}>
            هيظهرلك في الصفحة الرئيسية كل يوم، تعلّم على اللي عملته، وتشوف أيامك كلها في «إحصاءاتك».
          </Text>
        </View>
      ) : null}
    </CoverScrollPage>

      {/* Back and next stay at the foot of the screen, with the count chosen so far. */}
      <View style={[s.bar, { paddingBottom: insets.bottom + 12, backgroundColor: colors.bgFrom, borderTopColor: colors.border }]}>
        {/* What is chosen so far, at the start; back and next, short, at the end. */}
        <View style={s.barCount}>
          <Text style={[s.barLabel, { color: colors.textSecondary }]}>
            <Text style={[s.barNum, { color: colors.primary }]}>{toArabicNum(total)}</Text>
            {'  مختار'}
          </Text>
        </View>
        {step > 0 ? (
          <NavButton label="رجوع" onPress={() => setStep(step - 1)} />
        ) : null}
        {step < STEPS.length - 1 ? (
          <NavButton primary label="التالي" onPress={() => setStep(step + 1)} />
        ) : (
          <NavButton primary label="احفظ وردي" onPress={save} />
        )}
      </View>
    </View>
  )
}
/** Step 2: anything the reader wants that the app does not hold. */
function OwnStep({ own, setOwn }: { own: Own[]; setOwn: React.Dispatch<React.SetStateAction<Own[]>> }) {
  const { colors, radius } = useTokens()
  const [label, setLabel] = useState('')
  /*
   * One choice, not two: «مرة في اليوم» beside «كل يوم» asked the same thing
   * twice. Every day once, every day a number of times, or on chosen days.
   */
  const [mode, setMode] = useState<'daily' | 'count' | 'days'>('daily')
  const [n, setN] = useState(10)
  const [days, setDays] = useState<number[]>([])

  const kind: TaskKind = mode === 'count' ? 'count' : 'check'
  const when = mode === 'days' ? 'days' : 'daily'
  // Picking all seven is the same as every day.
  const onlyOn = when === 'days' && days.length && days.length < 7 ? [...days].sort() : undefined
  const ready = !!label.trim() && (when === 'daily' || days.length > 0)
  const toggleDay = (d: number) =>
    setDays((all) => (all.includes(d) ? all.filter((x) => x !== d) : [...all, d]))
  const add = () => {
    const clean = label.trim()
    if (!clean) return
    if (when === 'days' && !days.length) {
      showAlert('اختار الأيام', 'اختار يوم واحد على الأقل، أو خليها «كل يوم».')
      return
    }
    setOwn((o) => [
      ...o,
      { id: 'task-' + Date.now().toString(36) + o.length, label: clean, kind, target: kind === 'count' ? n : 1, onlyOn },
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
        {/* How often: one choice of three, each saying what it means. */}
        <Text style={[s.fieldLabel, { color: colors.textSecondary }]}>إمتى؟</Text>
        <View style={s.modes}>
          {([
            { key: 'daily', icon: 'check', title: 'كل يوم', hint: 'مرة واحدة' },
            { key: 'count', icon: 'repeat', title: 'بعدد', hint: 'كل يوم بعدد' },
            { key: 'days', icon: 'clock', title: 'أيام معينة', hint: 'تختارها' },
          ] as const).map((m) => {
            const on = mode === m.key
            return (
              <PressableScale key={m.key} onPress={() => setMode(m.key)} haptic="Light" scaleTo={0.96} style={s.flex}>
                <View
                  style={[
                    s.mode,
                    {
                      borderRadius: radius.md,
                      borderColor: on ? colors.primary : colors.border,
                      backgroundColor: on ? alpha(colors.primary, 0.16) : alpha(colors.textSecondary, 0.06),
                    },
                  ]}
                >
                  <Icon name={m.icon} size={18} color={on ? colors.primary : colors.textSecondary} />
                  <Text style={[s.modeTitle, { color: on ? colors.primary : colors.textPrimary }]}>{m.title}</Text>
                  <Text style={[s.modeHint, { color: colors.textSecondary }]}>{m.hint}</Text>
                </View>
              </PressableScale>
            )
          })}
        </View>

        {mode === 'count' ? (
          <View style={s.counter}>
            <Text style={[s.fieldLabel, { color: colors.textSecondary }]}>كام مرة كل يوم؟</Text>
            <View style={s.stepperRow}>
              <StepperBtn sign="−" disabled={n <= 1} onPress={() => setN((x) => Math.max(1, x - 1))} />
              <Text style={[s.counterNum, { color: colors.primary }]}>{toArabicNum(n)}</Text>
              <StepperBtn sign="+" disabled={n >= 10000} onPress={() => setN((x) => Math.min(10000, x + 1))} />
            </View>
            <View style={s.quick}>
              {[3, 7, 10, 33, 100].map((q) => {
                const sel = n === q
                return (
                  <PressableScale key={q} onPress={() => setN(q)} haptic="Light" scaleTo={0.92}>
                    <View style={[s.quickChip, { borderRadius: radius.full, borderColor: sel ? colors.primary : colors.borderControl, backgroundColor: sel ? colors.primary : 'transparent' }]}>
                      <Text style={[s.amountTxt, { color: sel ? colors.textOnPrimary : colors.textPrimary }]}>{toArabicNum(q)}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </View>
        ) : null}

        {mode === 'days' ? (
          <View>
            <Text style={[s.fieldLabel, { color: colors.textSecondary }]}>اختار الأيام</Text>
            <View style={s.days}>
              {WEEK.map((w) => {
                const sel = days.includes(w.day)
                return (
                  <PressableScale key={w.day} onPress={() => toggleDay(w.day)} haptic="Light" scaleTo={0.92}>
                    <View style={[s.dayChip, { borderRadius: radius.full, borderColor: sel ? colors.primary : colors.borderControl, backgroundColor: sel ? colors.primary : 'transparent' }]}>
                      <Text style={[s.amountTxt, { color: sel ? colors.textOnPrimary : colors.textPrimary }]}>{w.label}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </View>
        ) : null}

        <PressableScale onPress={add} haptic="Light" scaleTo={0.96} disabled={!ready}>
          <View
            style={[
              s.addBtn,
              {
                borderRadius: radius.md,
                backgroundColor: ready ? colors.primary : 'transparent',
                borderWidth: 1.5,
                borderColor: ready ? colors.primary : alpha(colors.primary, 0.45),
              },
            ]}
          >
            <Icon name="plus" size={16} color={ready ? colors.textOnPrimary : colors.primary} />
            <Text style={[s.addTxt, { color: ready ? colors.textOnPrimary : colors.primary }]}>
              {ready ? 'ضيفه لوردك' : 'اكتب الأول وبعدين ضيف'}
            </Text>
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
                  <View style={s.flex}>
                    <Text style={[s.label, { color: colors.textPrimary }]}>{o.label}</Text>
                    <Text style={[s.note, { color: colors.textSecondary }]}>{daysText(o.onlyOn)}</Text>
                  </View>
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
  const { colors } = useTokens()
  return (
    <View style={s.steps}>
      {STEPS.map((label, i) => {
        const done = i < step
        const here = i === step
        return (
          <React.Fragment key={label}>
            {i > 0 ? (
              <View style={[s.stepLine, { backgroundColor: i <= step ? colors.primary : alpha(colors.textSecondary, 0.25) }]} />
            ) : null}
            <PressableScale onPress={() => onStep(i)} haptic="Light" scaleTo={0.94}>
              <View style={s.stepItem}>
                <View
                  style={[
                    s.stepDot,
                    {
                      backgroundColor: done || here ? colors.primary : 'transparent',
                      borderColor: done || here ? colors.primary : colors.borderControl,
                    },
                  ]}
                >
                  {done ? (
                    <Icon name="check" size={14} color={colors.textOnPrimary} />
                  ) : (
                    <Text style={[s.stepNum, { color: here ? colors.textOnPrimary : colors.textSecondary }]}>{toArabicNum(i + 1)}</Text>
                  )}
                </View>
                <Text style={[s.stepTxt, { color: here ? colors.primary : colors.textSecondary }]}>{label}</Text>
              </View>
            </PressableScale>
          </React.Fragment>
        )
      })}
    </View>
  )
}

/** How many times on the beads: one of the usual counts, or a number typed in. */
function AmountPick({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  const { colors, radius } = useTokens()
  const [typing, setTyping] = useState(!AMOUNTS.includes(value))
  const [text, setText] = useState(typing ? toArabicNum(value) : '')

  const onType = (raw: string) => {
    // The phone's keyboard may give either set of digits.
    const digits = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '').replace(/^0+/, '')
    const n = Math.min(MAX_AMOUNT, Number(digits))
    setText(n ? toArabicNum(n) : '')
    if (n) onPick(n)
  }

  return (
    <View style={s.amountRow}>
      {AMOUNTS.map((n) => {
        const sel = !typing && value === n
        return (
          <PressableScale key={n} onPress={() => { setTyping(false); onPick(n) }} haptic="Light" scaleTo={0.92} style={s.amountSlot}>
            <View style={[s.amount, { borderRadius: radius.full, borderColor: sel ? colors.primary : colors.borderControl, backgroundColor: sel ? colors.primary : 'transparent' }]}>
              <Text style={[s.amountTxt, { color: sel ? colors.textOnPrimary : colors.textPrimary }]}>{toArabicNum(n)}</Text>
            </View>
          </PressableScale>
        )
      })}
      {typing ? (
        <TextInput
          value={text}
          onChangeText={onType}
          // Left empty, it goes back to the count still in force.
          onBlur={() => { if (!text) setText(toArabicNum(value)) }}
          placeholder="اكتب العدد"
          placeholderTextColor={colors.textSecondary}
          keyboardType="number-pad"
          returnKeyType="done"
          autoFocus={!text}
          accessibilityLabel="عدد مرات الذكر"
          style={[s.amountOther, s.amountInput, { borderRadius: radius.full, borderColor: colors.primary, color: colors.textPrimary }]}
        />
      ) : (
        <PressableScale onPress={() => { setText(''); setTyping(true) }} haptic="Light" scaleTo={0.92} style={s.amountOther}>
          <View style={[s.amount, { borderRadius: radius.full, borderColor: colors.borderControl }]}>
            <Text numberOfLines={1} style={[s.amountTxt, { color: colors.textPrimary }]}>رقم تاني</Text>
          </View>
        </PressableScale>
      )}
    </View>
  )
}

function StepperBtn({ sign, onPress, disabled }: { sign: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View style={[s.stepperBtn, { borderColor: colors.borderControl, backgroundColor: alpha(colors.textSecondary, 0.08), opacity: disabled ? 0.35 : 1 }]}>
        <Text style={[s.stepperSign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

function RowIcon({ name, on }: { name: IconName; on: boolean }) {
  const { colors, radius } = useTokens()
  return (
    <View style={[s.icon, { borderRadius: radius.md, backgroundColor: alpha(colors.primary, on ? 0.16 : 0.07) }]}>
      <Icon name={name} size={18} color={colors.primary} />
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
    <PressableScale onPress={onPress} haptic={primary ? 'Medium' : 'Light'} scaleTo={0.96}>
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
  steps: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 },
  stepItem: { alignItems: 'center', gap: 6, width: 78 },
  stepDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontSize: 13, fontWeight: '800' },
  stepLine: { flex: 1, height: 2, marginTop: 14, borderRadius: 1 },
  stepTxt: { alignSelf: 'stretch', fontSize: 11.5, fontWeight: '700', textAlign: 'center' },

  levels: { gap: 10, paddingHorizontal: 2, paddingBottom: 4 },
  level: { width: 104, borderWidth: 1, padding: 12, gap: 4 },
  levelTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  levelStep: { fontSize: 12, fontWeight: '800' },
  levelName: { fontSize: 16, fontWeight: '800', textAlign: 'left' },
  levelCount: { fontSize: 11.5, textAlign: 'left' },

  group: { marginTop: 22 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  groupIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  groupTitle: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'left' },
  groupBadge: { minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  groupBadgeTxt: { fontSize: 12, fontWeight: '800' },
  cards: { gap: 8 },
  pick: { borderWidth: 1 },

  summary: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderWidth: 1, marginTop: 8, marginBottom: 14 },
  summaryNum: { fontSize: 44, fontWeight: '900', lineHeight: 52 },
  summaryTitle: { fontSize: 18, fontWeight: '800', textAlign: 'left' },
  summarySub: { fontSize: 12.5, marginTop: 3, textAlign: 'left' },
  countPill: { paddingHorizontal: 10, paddingVertical: 4 },

  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth,
  },
  barCount: { flex: 1, justifyContent: 'center' },
  barNum: { fontSize: 24, fontWeight: '900' },
  barLabel: { fontSize: 13, fontWeight: '700', textAlign: 'left' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  icon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14.5, fontWeight: '700', textAlign: 'left' },
  note: { fontSize: 11.5, marginTop: 2, lineHeight: 17, textAlign: 'left' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  target: { fontSize: 13, fontWeight: '800' },

  amounts: { gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  amountLabel: { fontSize: 12, fontWeight: '700', textAlign: 'left' },
  // One line that never wraps: the typed number opens in the last slot's place,
  // so the card keeps its height.
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountSlot: { flex: 1 },
  amountOther: { flex: 1.8 },
  amount: { borderWidth: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  amountTxt: { fontSize: 13, fontWeight: '700' },
  amountInput: { borderWidth: 1.5, height: 40, minWidth: 0, paddingHorizontal: 8, paddingVertical: 0, fontSize: 13, fontWeight: '700', textAlign: 'center' },

  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14.5 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', marginTop: 16, marginBottom: 8, textAlign: 'left' },
  modes: { flexDirection: 'row', gap: 8 },
  mode: { borderWidth: 1.5, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', gap: 4 },
  modeTitle: { fontSize: 14, fontWeight: '800' },
  modeHint: { fontSize: 10.5 },
  counter: {},
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  stepperBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepperSign: { fontSize: 22, fontWeight: '700', lineHeight: 26 },
  counterNum: { fontSize: 34, fontWeight: '900', minWidth: 90, textAlign: 'center' },
  quick: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 },
  quickChip: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6 },
  dayChip: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  kind: { marginTop: 12 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  countInput: { borderWidth: 1, width: 90, paddingVertical: 6, fontSize: 15, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 18 },
  addTxt: { fontSize: 14, fontWeight: '800' },
  remove: { padding: 4 },

  empty: { padding: 18, textAlign: 'center', fontSize: 13 },
  hint: { fontSize: 12.5, lineHeight: 20, marginTop: 12, paddingHorizontal: 4, textAlign: 'left' },

  nav: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24 },
  navMain: { flex: 1 },
  navBtn: { paddingVertical: 12, paddingHorizontal: 24, alignItems: 'center', minWidth: 96 },
  navTxt: { fontSize: 15, fontWeight: '800' },
})
