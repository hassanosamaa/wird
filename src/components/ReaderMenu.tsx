import React, { useEffect, useRef, useState } from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import type { TafsirStyle } from '@/store/quran'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The three tafsirs, plainest first: a short name for the switch, a line on each. */
const TAFSIRS = [
  { key: 'easy', title: 'سهل جدًا', hint: 'كلام بسيط زي ما بنتكلم، ومعاه ليه الكلمة دي بالذات — من غير نت' },
  { key: 'simple', title: 'مبسّط', hint: 'المختصر ومعاني الكلمات ولطائف السعدي' },
  { key: 'muyassar', title: 'الميسّر', hint: 'التفسير الميسّر من مجمع الملك فهد — من غير نت بعد تحميل المصحف' },
] as const

interface Props {
  visible: boolean
  onClose: () => void
  /** Quran body size, in points, with the bounds the typography scale allows. */
  fontSize: number
  minFontSize: number
  maxFontSize: number
  onFontSize: (next: number) => void
  showTranslation: boolean
  onShowTranslation: (next: boolean) => void
  /** Which tafsir explains the ayahs — under them, and when one is tapped. */
  tafsirStyle: TafsirStyle
  onTafsirStyle: (next: TafsirStyle) => void
  memorizeMode: boolean
  onMemorizeMode: (next: boolean) => void
  /** The surah coloured by tajweed rule, and the sheet that says what each colour means. */
  tajweed: boolean
  onTajweed: (next: boolean) => void
  onTajweedLegend: () => void
  /** Focus mode hides the header, so the sheet closes behind it. */
  autoScroll: boolean
  onAutoScroll: (next: boolean) => void
  autoScrollSpeed: number
  onAutoScrollSpeed: (next: number) => void
  onFocusMode: () => void
  /** Opens the choice between this mushaf and the Madani one. */
  onMushafStyle: () => void
  /** Opens the self-test over a juz, hizb or quarter. */
  onTest: () => void
  /** Opens the whole-surah listening, in Al-Husary's voice. */
  onListenSurah: () => void
}

/**
 * The reading options for a surah, gathered behind one header button.
 *
 * The header used to carry five bare controls — two letter sizes, a string of
 * beads and a compass among them — which cost most of the row and told the
 * reader nothing about what they did. Here each one gets a name, a sentence
 * and an icon that matches it, and the page keeps its width for the surah.
 */
export function ReaderMenu({
  visible, onClose,
  fontSize, minFontSize, maxFontSize, onFontSize,
  showTranslation, onShowTranslation, tafsirStyle, onTafsirStyle,
  memorizeMode, onMemorizeMode,
  tajweed, onTajweed, onTajweedLegend,
  autoScroll, onAutoScroll, autoScrollSpeed, onAutoScrollSpeed,
  onFocusMode, onMushafStyle, onTest, onListenSurah,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()

  /*
   * The choices are held here while the sheet is open and handed to the page
   * once, as it closes. Every one of them re-lays the whole surah — in
   * Al-Baqarah, with the tajweed colours on, that is a pause per tap — so
   * the sheet answers at once and the page is rebuilt a single time behind it.
   */
  const now = { fontSize, showTranslation, tafsirStyle, memorizeMode, tajweed, autoScroll, autoScrollSpeed }
  const [d, setD] = useState(now)
  const draft = useRef(now)
  draft.current = d
  useEffect(() => {
    if (visible) setD(now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])
  const put = <K extends keyof typeof now>(k: K, v: (typeof now)[K]) => setD((x) => ({ ...x, [k]: v }))

  /** Hands the page whatever changed, after the sheet has slid away. */
  const commit = () => {
    const x = draft.current
    setTimeout(() => {
      if (x.fontSize !== fontSize) onFontSize(x.fontSize)
      if (x.showTranslation !== showTranslation) onShowTranslation(x.showTranslation)
      if (x.tafsirStyle !== tafsirStyle) onTafsirStyle(x.tafsirStyle)
      if (x.memorizeMode !== memorizeMode) onMemorizeMode(x.memorizeMode)
      if (x.tajweed !== tajweed) onTajweed(x.tajweed)
      if (x.autoScroll !== autoScroll) onAutoScroll(x.autoScroll)
      if (x.autoScrollSpeed !== autoScrollSpeed) onAutoScrollSpeed(x.autoScrollSpeed)
    }, 260)
  }
  const close = () => { commit(); onClose() }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      {/* Tapping the dimmed area is the quickest way out. */}
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={close}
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

          {/* ── Heading ───────────────────────────────────────────────── */}
          <View style={s.head}>
            <View
              style={[
                s.headIcon,
                { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
              ]}
            >
              <Icon name="options" size={18} color={colors.primary} />
            </View>
            <View style={s.headText}>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              >
                خيارات القراءة
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                اختار براحتك — الصفحة بتتظبط مرة واحدة لما تقفل
              </Text>
            </View>
          </View>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <LinkRow
              icon="headphones"
              title="اسمع السورة كلها"
              hint="آية آية بصوت القارئ اللي تختاره — الحصري أو المنشاوي أو البنا أو عبد الباسط أو مشاري"
              onPress={() => { commit(); onListenSurah() }}
            />

            <LinkRow
              icon="mushaf"
              title="شكل المصحف"
              hint="المصحف ده، أو مصحف المدينة بصفحاته وخطه"
              onPress={() => { commit(); onMushafStyle() }}
            />

            {/* ── Font size ─────────────────────────────────────────────── */}
            <View
              style={[
                s.row,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <RowIcon icon="textSize" active={false} />
              <View style={s.rowText}>
                <Text style={[s.rowTitle, { color: colors.textPrimary }]}>حجم الخط</Text>
                <Text style={[s.rowHint, { color: colors.textSecondary }]}>
                  كبّر أو صغّر حجم الآيات — الآن {toArabicNum(d.fontSize)}
                </Text>
              </View>
              <View style={s.steppers}>
                <SizeButton
                  label="أ−"
                  disabled={d.fontSize <= minFontSize}
                  onPress={() => put('fontSize', Math.max(minFontSize, d.fontSize - 2))}
                />
                <SizeButton
                  label="أ+"
                  disabled={d.fontSize >= maxFontSize}
                  onPress={() => put('fontSize', Math.min(maxFontSize, d.fontSize + 2))}
                />
              </View>
            </View>

            {/* ── Tafsir: shown under the ayat or not, and which one — one card ── */}
            <View
              style={[
                s.tafsirCard,
                {
                  backgroundColor: d.showTranslation ? alpha(colors.primary, 0.06) : colors.surface,
                  borderColor: d.showTranslation ? alpha(colors.primary, 0.4) : colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <PressableScale onPress={() => put('showTranslation', !d.showTranslation)} haptic="Light" scaleTo={0.98}>
                <View style={s.tafsirHead}>
                  <RowIcon icon="book" active={d.showTranslation} />
                  <View style={s.rowText}>
                    <Text style={[s.rowTitle, { color: colors.textPrimary }]}>التفسير</Text>
                    <Text style={[s.rowHint, { color: colors.textSecondary }]}>اعرض معنى كل آية تحتها</Text>
                  </View>
                  <Switch active={d.showTranslation} />
                </View>
              </PressableScale>

              {/* Which one — also the one a tapped ayah opens. */}
              <View style={[s.segments, { backgroundColor: alpha(colors.textSecondary, 0.1), borderRadius: radius.md }]}>
                {TAFSIRS.map((o) => {
                  const on = d.tafsirStyle === o.key
                  return (
                    <Pressable
                      key={o.key}
                      onPress={() => put('tafsirStyle', o.key)}
                      style={[s.segment, { borderRadius: radius.sm, backgroundColor: on ? colors.surfaceSolid : 'transparent', borderColor: on ? alpha(colors.primary, 0.5) : 'transparent' }]}
                    >
                      <Text style={[s.segmentTxt, { color: on ? colors.primary : colors.textSecondary }]}>{o.title}</Text>
                    </Pressable>
                  )
                })}
              </View>
              <Text style={[s.tafsirHint, { color: colors.textSecondary }]}>
                {TAFSIRS.find((o) => o.key === d.tafsirStyle)?.hint}
              </Text>
            </View>

            <OptionRow
              icon="palette"
              title="التجويد بالألوان"
              hint="لوّن أحكام التجويد في السورة: المدود والغنة والإخفاء والإدغام والقلقلة"
              active={d.tajweed}
              onPress={() => put('tajweed', !d.tajweed)}
            />
            <OptionRow
              icon="school"
              title="وضع الحفظ"
              hint="يُخفي الآيات واكشفها واحدة واحدة"
              active={d.memorizeMode}
              onPress={() => put('memorizeMode', !d.memorizeMode)}
            />

            <LinkRow
              icon="school"
              title="اختبر نفسك"
              hint="على جزء أو حزب أو ربع — آيات أو كلمات أو تجويد أو تفسير"
              onPress={() => { commit(); onTest() }}
            />

            <OptionRow
              icon="scroll"
              title="التمرير التلقائي"
              hint="تزحف الصفحة وأنت تقرأ، وتتوقّف ما دام هناك صوت يُشغَّل"
              active={d.autoScroll}
              onPress={() => put('autoScroll', !d.autoScroll)}
            />

            {/* Only worth a row once something is moving. */}
            {d.autoScroll ? (
              <View
                style={[
                  s.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <RowIcon icon="clock" active={false} />
                <View style={s.rowText}>
                  <Text style={[s.rowTitle, { color: colors.textPrimary }]}>سرعة التمرير</Text>
                  <Text style={[s.rowHint, { color: colors.textSecondary }]}>
                    {toArabicNum(d.autoScrollSpeed)} نقطة في الثانية
                  </Text>
                </View>
                <View style={s.steppers}>
                  <SizeButton
                    label="−"
                    disabled={d.autoScrollSpeed <= 6}
                    onPress={() => put('autoScrollSpeed', d.autoScrollSpeed - 6)}
                  />
                  <SizeButton
                    label="+"
                    disabled={d.autoScrollSpeed >= 96}
                    onPress={() => put('autoScrollSpeed', d.autoScrollSpeed + 6)}
                  />
                </View>
              </View>
            ) : null}

            <OptionRow
              icon="expand"
              title="وضع التركيز"
              hint="اقرأ بملء الشاشة بلا أي أزرار"
              active={false}
              onPress={() => {
                close()
                onFocusMode()
              }}
            />

          </ScrollView>

          {/* ── Done ──────────────────────────────────────────────────── */}
          <PressableScale onPress={close} haptic="Light" scaleTo={0.97}>
            <View
              style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}
            >
              <Icon name="check" size={16} color={colors.textOnPrimary} />
              <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/** A named option with a switch on the end. */
export function OptionRow({
  icon, title, hint, active, onPress,
}: {
  icon: IconName
  title: string
  hint: string
  active: boolean
  onPress: () => void
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View
        style={[
          s.row,
          {
            backgroundColor: active ? alpha(colors.primary, 0.1) : colors.surface,
            borderColor: active ? alpha(colors.primary, 0.4) : colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <RowIcon icon={icon} active={active} />
        <View style={s.rowText}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.rowHint, { color: colors.textSecondary }]}>{hint}</Text>
        </View>
        <Switch active={active} />
      </View>
    </PressableScale>
  )
}

/** A row that opens something else, rather than switching it on or off. */
export function LinkRow({
  icon, title, hint, onPress,
}: {
  icon: IconName
  title: string
  hint: string
  onPress: () => void
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View
        style={[
          s.row,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <RowIcon icon={icon} active={false} />
        <View style={s.rowText}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.rowHint, { color: colors.textSecondary }]}>{hint}</Text>
        </View>
        {/* Pointing the way the reader is going: the sheet opens from here. */}
        <View style={s.chevron}>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </View>
      </View>
    </PressableScale>
  )
}

export function RowIcon({ icon, active }: { icon: IconName; active: boolean }) {
  const { colors, radius } = useTokens()
  const tint = active ? colors.primary : colors.textSecondary
  return (
    <View
      style={[
        s.rowIcon,
        {
          borderRadius: radius.sm,
          backgroundColor: alpha(tint, active ? 0.16 : 0.1),
        },
      ]}
    >
      <Icon name={icon} size={18} color={tint} />
    </View>
  )
}

/**
 * The knob is placed by physical `left` rather than by flex alignment, since
 * the reader runs right-to-left and a flex end would follow the writing.
 */
function Switch({ active }: { active: boolean }) {
  const { colors } = useTokens()
  return (
    <View
      style={[
        s.track,
        {
          backgroundColor: active ? colors.primary : alpha(colors.textSecondary, 0.25),
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <View
        style={[
          s.knob,
          { backgroundColor: active ? colors.textOnPrimary : colors.surfaceSolid },
          { left: active ? 21 : 3 },
        ]}
      />
    </View>
  )
}

/** The أ− / أ+ pair, held to the size bounds of the typography scale. */
export function SizeButton({
  label, onPress, disabled,
}: {
  label: string
  onPress: () => void
  disabled: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.sizeBtn,
          {
            backgroundColor: colors.surfaceSolid,
            borderColor: colors.border,
            borderRadius: radius.sm,
            opacity: disabled ? 0.4 : 1,
          },
        ]}
      >
        <Text style={[s.sizeBtnText, { color: colors.textPrimary }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

/** The sheet's own styles, shared with the Madani mushaf's options. */
export const menuStyles = StyleSheet.create({
  flex: { flex: 1 },
  styleList: { gap: 8 },
  tafsirCard: { borderWidth, padding: 12, gap: 10 },
  tafsirHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  segments: { flexDirection: 'row', padding: 3, gap: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderWidth: 1 },
  segmentTxt: { fontSize: 13, fontWeight: '800' },
  tafsirHint: { fontSize: 11, lineHeight: 16, textAlign: 'left' },
  styleLabel: { fontSize: 12, fontWeight: '700', textAlign: 'left', marginTop: 2 },
  styleCard: { borderWidth: 1.2, paddingHorizontal: 12, paddingVertical: 10, gap: 3 },
  styleHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  /*
   * Capped, and its options scroll.
   *
   * Left to grow, the sheet asked for more height than the screen has — nine
   * rows, a heading and a button — and Yoga answered by squeezing every row
   * until they overlapped into an unreadable band above the navigation bar.
   * A ceiling plus a scrolling middle keeps the heading and the button where
   * they can always be reached and lets the rows between them run as long as
   * they need to.
   */
  sheet: { maxHeight: '88%', padding: 16, paddingTop: 10, borderWidth, gap: 8 },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 8, paddingBottom: 2 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1 },
  title: { fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 2 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth,
  },
  rowIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowHint: { fontSize: 11, marginTop: 2, lineHeight: 15 },

  chevron: { transform: [{ rotate: '90deg' }] },

  steppers: { flexDirection: 'row', gap: 6 },
  sizeBtn: {
    width: 40,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
  },
  sizeBtnText: { fontSize: 14, fontWeight: '800' },

  track: { width: 44, height: 26, borderRadius: 13, borderWidth, justifyContent: 'center' },
  knob: { position: 'absolute', width: 20, height: 20, borderRadius: 10 },

  /*
   * Given a height of its own, and a label with a line height of its own.
   *
   * Belt and braces over the `PressableScale` fix: with nothing in here
   * carrying a fixed size — no icon tile, no switch, as every row above has —
   * there was nothing to stop the whole thing measuring to nothing, and it
   * did. The button came out as its own padding with an invisible label
   * inside. A minimum height and an explicit line height both have to be
   * ignored before that can happen again.
   */
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  doneText: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
})
const s = menuStyles
