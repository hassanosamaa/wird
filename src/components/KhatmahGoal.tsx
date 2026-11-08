import React, { useMemo, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SurfaceCard } from '@/components/ui'

/** The mushaf, in pages. */
const TOTAL_PAGES = 604

/** The spans people actually set themselves, in days. */
const CHOICES = [
  { days: 7, label: 'أسبوع' },
  { days: 15, label: 'نصف شهر' },
  { days: 30, label: 'شهر' },
  { days: 60, label: 'شهران' },
  { days: 90, label: 'ثلاثة أشهر' },
  { days: 180, label: 'ستة أشهر' },
  { days: 365, label: 'سنة' },
]

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const DAY = 24 * 60 * 60 * 1000

export interface KhatmahProgress {
  /** The furthest page reached, however it was reached. */
  reached: number
  remaining: number
  /** Whole days left of the span, at least one while it is running. */
  daysLeft: number | null
  /** Pages to read today to stay on course. */
  perDay: number | null
  /** Pages ahead of where the plan expects — negative when behind. */
  drift: number | null
}

/**
 * How far through the mushaf the reader is, and what today asks of them.
 *
 * Progress is the furthest page reached rather than a count of pages seen:
 * the question is where someone is in the book, and pages opened out of
 * order would otherwise flatter the answer. It is taken from whichever says
 * further — the pages turned while reading, or the verse flagged by hand,
 * since flagging a verse is the clearest statement of "I am here" the app
 * ever gets.
 */
export function khatmahProgress(
  pagesRead: number[],
  bookmarkPages: number[],
  startedAt: number | null,
  targetDays: number | null
): KhatmahProgress {
  const reached = Math.min(
    TOTAL_PAGES,
    Math.max(0, ...pagesRead, ...bookmarkPages)
  )
  const remaining = Math.max(0, TOTAL_PAGES - reached)

  if (targetDays == null || startedAt == null) {
    return { reached, remaining, daysLeft: null, perDay: null, drift: null }
  }

  const elapsed = Math.floor((Date.now() - startedAt) / DAY)
  const daysLeft = Math.max(1, targetDays - elapsed)
  const perDay = remaining === 0 ? 0 : Math.ceil(remaining / daysLeft)

  // Where the plan expected to be by now, against where the reader is.
  const expected = Math.min(TOTAL_PAGES, Math.round((TOTAL_PAGES / targetDays) * elapsed))
  return { reached, remaining, daysLeft, perDay, drift: reached - expected }
}

/**
 * A khatmah with a date on it.
 *
 * Someone who means to finish within a month does not want to be told to
 * read four pages a day and left to work out the rest; they want to know
 * whether today's reading keeps the promise. So the span is what is chosen,
 * and the daily share is worked back from it and from how far they have
 * actually got.
 */
export function KhatmahGoal() {
  const { colors, radius } = useTokens()
  const { khatmah, bookmarks, setKhatmahTarget } = useQuranStore()
  const [picking, setPicking] = useState(false)

  const bookmarkPages = useMemo(
    () => bookmarks.map((b) => b.page ?? 0).filter((p) => p > 0),
    [bookmarks]
  )

  const p = useMemo(
    () => khatmahProgress(
      khatmah.pagesRead, bookmarkPages, khatmah.startedAt, khatmah.targetDays
    ),
    [khatmah.pagesRead, bookmarkPages, khatmah.startedAt, khatmah.targetDays]
  )

  const fraction = p.reached / TOTAL_PAGES
  const chosen = CHOICES.find((c) => c.days === khatmah.targetDays)
  const finished = p.remaining === 0 && p.reached > 0

  return (
    <>
      <SurfaceCard padding={16}>
        <View style={s.head}>
          <View
            style={[
              s.badge,
              { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
            ]}
          >
            <Icon name="book" size={19} color={colors.primary} />
          </View>
          <View style={s.flex}>
            <Text style={[s.title, { color: colors.textPrimary }]}>ختمتي</Text>
            <Text style={[s.sub, { color: colors.textSecondary }]}>
              {khatmah.targetDays == null
                ? 'حدّد مدّة تختم فيها'
                : 'تختم خلال ' + (chosen?.label ?? toArabicNum(khatmah.targetDays) + ' يومًا')}
            </Text>
          </View>
          <PressableScale onPress={() => setPicking(true)} haptic="Light" scaleTo={0.9}>
            <View style={s.editBtn}>
              <Icon name="edit" size={15} color={colors.textSecondary} />
            </View>
          </PressableScale>
        </View>

        {/* How far through the book. */}
        <View style={[s.track, { backgroundColor: colors.separator }]}>
          <View
            style={[
              s.fill,
              {
                width: `${Math.max(fraction * 100, fraction > 0 ? 2 : 0)}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
        <Text style={[s.reached, { color: colors.textSecondary }]}>
          صفحة {toArabicNum(p.reached)} من {toArabicNum(TOTAL_PAGES)}
          {'  ·  '}
          {toArabicNum(Math.round(fraction * 100))}٪
        </Text>

        {/* What today asks. */}
        {khatmah.targetDays == null ? (
          <PressableScale onPress={() => setPicking(true)} haptic="Light" scaleTo={0.98}>
            <View
              style={[
                s.cta,
                { backgroundColor: colors.primary, borderRadius: radius.md },
              ]}
            >
              <Text style={[s.ctaText, { color: colors.textOnPrimary }]}>
                متى تريد أن تختم؟
              </Text>
            </View>
          </PressableScale>
        ) : finished ? (
          <Text style={[s.done, { color: colors.success }]}>
            تمّت الختمة — تقبّل الله منك
          </Text>
        ) : (
          <>
            <View style={[s.todayRow, { borderTopColor: colors.separator }]}>
              <Text style={[s.todayLabel, { color: colors.textSecondary }]}>اليوم</Text>
              <View style={s.flex} />
              <Text style={[s.todayValue, { color: colors.primary }]}>
                {toArabicNum(p.perDay ?? 0)} صفحات
              </Text>
            </View>
          </>
        )}

      </SurfaceCard>

      <TargetPicker
        visible={picking}
        current={khatmah.targetDays}
        onPick={(days) => { setKhatmahTarget(days); setPicking(false) }}
        onClose={() => setPicking(false)}
      />
    </>
  )
}


function TargetPicker({
  visible, current, onPick, onClose,
}: {
  visible: boolean
  current: number | null
  onPick: (days: number | null) => void
  onClose: () => void
}) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            s.sheet,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: insets.bottom + 14,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <Text
            style={[s.sheetTitle, { color: colors.textPrimary, fontSize: typography.subtitle }]}
          >
            متى تريد أن تختم؟
          </Text>
          <Text style={[s.sheetSub, { color: colors.textSecondary }]}>
            سنحسب لك نصيب كل يوم، ونُراجعه كلّما قرأت
          </Text>

          <View style={s.choices}>
            {CHOICES.map((choice) => {
              const active = current === choice.days
              const perDay = Math.ceil(TOTAL_PAGES / choice.days)
              return (
                <PressableScale
                  key={choice.days}
                  onPress={() => onPick(choice.days)}
                  haptic="Light"
                  scaleTo={0.97}
                >
                  <View
                    style={[
                      s.choice,
                      {
                        borderRadius: radius.md,
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active
                          ? alpha(colors.primary, 0.12)
                          : colors.surface,
                      },
                    ]}
                  >
                    <View style={s.check}>
                      {active ? (
                        <Icon name="check" size={15} color={colors.primary} />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        s.choiceLabel,
                        { color: active ? colors.primary : colors.textPrimary },
                      ]}
                    >
                      {choice.label}
                    </Text>
                    <View style={s.flex} />
                    <Text style={[s.choiceHint, { color: colors.textSecondary }]}>
                      {toArabicNum(perDay)} صفحة يوميًا
                    </Text>
                  </View>
                </PressableScale>
              )
            })}
          </View>

          {current != null ? (
            <PressableScale onPress={() => onPick(null)} haptic="Light" scaleTo={0.97}>
              <View style={[s.clear, { borderColor: colors.border, borderRadius: radius.md }]}>
                <Text style={[s.clearText, { color: colors.textSecondary }]}>
                  بدون مدّة محدّدة
                </Text>
              </View>
            </PressableScale>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  badge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', textAlign: 'right' },
  sub: { fontSize: 11, marginTop: 3, textAlign: 'right' },
  editBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 14 },
  fill: { height: '100%', borderRadius: 3 },
  reached: { fontSize: 11, marginTop: 7, textAlign: 'right' },

  cta: { alignItems: 'center', justifyContent: 'center', minHeight: 46, paddingVertical: 12, marginTop: 12 },
  ctaText: { fontSize: 14, fontWeight: '700', lineHeight: 19 },

  done: { fontSize: 13, fontWeight: '700', marginTop: 12, textAlign: 'center', lineHeight: 18 },

  todayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: borderWidth,
    marginTop: 12,
    paddingTop: 12,
  },
  todayLabel: { fontSize: 12 },
  todayValue: { fontSize: 15, fontWeight: '800' },


  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', padding: 16, paddingTop: 10, borderWidth, gap: 4 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { fontWeight: '800', textAlign: 'right' },
  sheetSub: { fontSize: 11, marginTop: 3, marginBottom: 10, textAlign: 'right' },

  choices: { gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth,
    paddingHorizontal: 12,
    minHeight: 48,
    paddingVertical: 12,
  },
  check: { width: 17, alignItems: 'center' },
  choiceLabel: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  choiceHint: { fontSize: 11 },

  clear: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
    minHeight: 46,
    paddingVertical: 12,
    marginTop: 10,
  },
  clearText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
})
