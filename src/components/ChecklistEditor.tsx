import React, { useState } from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import {
  useDaily, SUGGESTIONS, LEVELS, LEVEL_LABEL, LEVEL_NOTE, tasksForLevel,
  type DailyLevel,
} from '@/store/daily'

interface Props {
  visible: boolean
  onClose: () => void
}

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Editing the day's list.
 *
 * Three doors in, in the order someone needs them. A level, for the reader who
 * does not yet know what a day should hold and wants a sound answer in one
 * tap. The suggestions, for adding one thing to a list that is otherwise
 * right. And the plain text box, because no catalogue of ours will ever hold
 * the thing a particular person is working on — every row can be renamed,
 * moved or taken out, and anything can be written in.
 */
export function ChecklistEditor({ visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const {
    tasks, level, setLevel, addTask, addSuggestion,
    renameTask, removeTask, moveTask, restoreDefaults,
  } = useDaily()

  const [draft, setDraft] = useState('')

  const add = () => {
    addTask(draft)
    setDraft('')
  }

  const present = new Set(tasks.map((t) => t.id))
  const unused = SUGGESTIONS.filter((sug) => !present.has(sug.key))

  const pickLevel = (next: DailyLevel) => {
    if (level === next) return
    const count = tasksForLevel(next).length
    showAlert(
      'مستوى ' + LEVEL_LABEL[next] + '؟',
      `ستصير قائمتك ${toArabicNum(count)} أشياء. ما كتبتَه بنفسك يبقى كما هو.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'اختر', onPress: () => setLevel(next) },
      ]
    )
  }

  const confirmRemove = (id: string, label: string) => {
    showAlert(
      'حذف «' + label + '»؟',
      'سيختفي من قائمة اليوم. يمكنك إضافته مرة أخرى في أي وقت.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: () => removeTask(id) },
      ]
    )
  }

  const confirmRestore = () => {
    showAlert(
      'استعادة القائمة الأصلية؟',
      'ستعود قائمة المستوى السهل، وما أضفته سيُحذف.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'استعادة', style: 'destructive', onPress: restoreDefaults },
      ]
    )
  }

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

          <View style={s.head}>
            <View
              style={[
                s.headIcon,
                { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
              ]}
            >
              <Icon name="check" size={18} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              >
                قائمة يومك
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                {level ? LEVEL_NOTE[level] : 'قائمة من عندك'}
              </Text>
            </View>
          </View>

          <PressableScale
            onPress={() => { onClose(); router.push('/wird/build' as never) }}
            haptic="Light"
            scaleTo={0.98}
          >
            <View style={[s.buildRow, { backgroundColor: alpha(colors.primary, 0.1), borderRadius: radius.md }]}>
              <Icon name="plus" size={16} color={colors.primary} />
              <Text style={[s.buildTxt, { color: colors.primary }]}>اعمل وردك خطوة بخطوة</Text>
            </View>
          </PressableScale>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ── A whole day's list in one tap ──────────────────────── */}
            <Text style={[s.sectionLabel, { color: colors.textSecondary }]}>
              المستوى
            </Text>
            <View style={s.levels}>
              {LEVELS.map((lv) => {
                const on = level === lv
                return (
                  <PressableScale
                    key={lv}
                    onPress={() => pickLevel(lv)}
                    haptic="Light"
                    scaleTo={0.97}
                    style={s.levelItem}
                  >
                    <View
                      style={[
                        s.level,
                        {
                          borderColor: on ? colors.primary : colors.border,
                          backgroundColor: on
                            ? alpha(colors.primary, 0.1)
                            : 'transparent',
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          s.levelLabel,
                          { color: on ? colors.primary : colors.textPrimary },
                        ]}
                      >
                        {LEVEL_LABEL[lv]}
                      </Text>
                      <Text style={[s.levelCount, { color: colors.textSecondary }]}>
                        {toArabicNum(tasksForLevel(lv).length)} أشياء
                      </Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>

            {/* ── The list as it stands ──────────────────────────────── */}
            <Text style={[s.sectionLabel, { color: colors.textSecondary }]}>
              قائمتك {tasks.length ? `(${toArabicNum(tasks.length)})` : ''}
            </Text>

            {tasks.map((task, index) => (
              <View
                key={task.id}
                style={[
                  s.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                {/* Order is worth changing: a list is read top down, and the
                    thing done first belongs there. */}
                <View style={s.moves}>
                  <MoveBtn
                    icon="chevron"
                    flip
                    disabled={index === 0}
                    onPress={() => moveTask(task.id, -1)}
                  />
                  <MoveBtn
                    icon="chevron"
                    disabled={index === tasks.length - 1}
                    onPress={() => moveTask(task.id, 1)}
                  />
                </View>

                {task.icon ? (
                  <Icon name={task.icon} size={15} color={colors.textSecondary} />
                ) : null}

                <TextInput
                  value={task.label}
                  onChangeText={(text) => renameTask(task.id, text)}
                  style={[s.input, { color: colors.textPrimary }]}
                  placeholderTextColor={colors.textSecondary}
                  textAlign="right"
                  returnKeyType="done"
                />

                {task.kind === 'count' ? (
                  <Text style={[s.badge, { color: colors.textSecondary }]}>
                    {toArabicNum(task.target)}
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => confirmRemove(task.id, task.label)}
                  hitSlop={8}
                  style={s.removeBtn}
                >
                  <Icon name="trash" size={16} color={colors.error} />
                </Pressable>
              </View>
            ))}

            {tasks.length === 0 ? (
              <Text style={[s.empty, { color: colors.textSecondary }]}>
                القائمة فارغة. اختر مستوى بالأعلى، أو اكتب أول شيء بالأسفل.
              </Text>
            ) : null}

            {/* ── One more thing, from what the app knows ─────────────── */}
            {unused.length ? (
              <>
                <Text style={[s.sectionLabel, { color: colors.textSecondary }]}>
                  اقتراحات — اضغط لتضيف
                </Text>
                <View style={s.chips}>
                  {unused.map((sug) => (
                    <PressableScale
                      key={sug.key}
                      onPress={() => addSuggestion(sug.key)}
                      haptic="Light"
                      scaleTo={0.94}
                    >
                      <View
                        style={[
                          s.chip,
                          { borderColor: colors.border, borderRadius: radius.sm },
                        ]}
                      >
                        <Icon name="plus" size={12} color={colors.primary} />
                        <Icon name={sug.icon} size={13} color={colors.textSecondary} />
                        <Text style={[s.chipText, { color: colors.textPrimary }]}>
                          {sug.label}
                        </Text>
                        {sug.kind === 'count' ? (
                          <Text style={[s.chipCount, { color: colors.textSecondary }]}>
                            {toArabicNum(sug.target)}
                          </Text>
                        ) : null}
                      </View>
                    </PressableScale>
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>

          {/* ── Adding ─────────────────────────────────────────────────── */}
          <View
            style={[
              s.addRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="اكتب شيئًا من عندك…"
              placeholderTextColor={colors.textSecondary}
              style={[s.input, { color: colors.textPrimary }]}
              textAlign="right"
              returnKeyType="done"
              onSubmitEditing={add}
            />
            <PressableScale onPress={add} haptic="Light" scaleTo={0.9} disabled={!draft.trim()}>
              <View
                style={[
                  s.addBtn,
                  {
                    backgroundColor: draft.trim() ? colors.primary : colors.border,
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <Icon name="plus" size={16} color={colors.textOnPrimary} />
              </View>
            </PressableScale>
          </View>

          <View style={s.actions}>
            <PressableScale onPress={confirmRestore} haptic="Light" scaleTo={0.97} style={s.flex}>
              <View style={[s.ghost, { borderColor: colors.border, borderRadius: radius.md }]}>
                <Text style={[s.ghostText, { color: colors.textSecondary }]}>
                  القائمة الأصلية
                </Text>
              </View>
            </PressableScale>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97} style={s.flex}>
              <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
                <Icon name="check" size={16} color={colors.textOnPrimary} />
                <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
              </View>
            </PressableScale>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function MoveBtn({
  icon, onPress, disabled, flip = false,
}: {
  icon: React.ComponentProps<typeof Icon>['name']
  onPress: () => void
  disabled: boolean
  flip?: boolean
}) {
  const { colors } = useTokens()
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} style={s.moveBtn}>
      <View style={{ transform: [{ rotate: flip ? '-90deg' : '90deg' }] }}>
        <Icon
          name={icon}
          size={13}
          color={disabled ? alpha(colors.textSecondary, 0.3) : colors.textSecondary}
        />
      </View>
    </Pressable>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  buildRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 11, marginHorizontal: 18, marginBottom: 8,
  },
  buildTxt: { fontSize: 14, fontWeight: '800' },
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', padding: 16, paddingTop: 10, borderWidth, gap: 8 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, marginTop: 2, textAlign: 'left' },

  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 8, paddingBottom: 2 },

  sectionLabel: { fontSize: 11, fontWeight: '700', textAlign: 'left', marginTop: 4 },

  // Six now rather than three — wrapped into two rows of three instead of
  // squeezed into one, which is what a plain flex row would have done.
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  levelItem: { flexBasis: '31%', flexGrow: 1 },
  level: { borderWidth, paddingVertical: 10, paddingHorizontal: 8, gap: 2 },
  levelLabel: { fontSize: 13, fontWeight: '800', textAlign: 'center', lineHeight: 18 },
  levelCount: { fontSize: 10, textAlign: 'center', lineHeight: 14 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth,
  },
  moves: { gap: 2 },
  moveBtn: { width: 22, height: 18, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: 14, fontWeight: '600', paddingVertical: 10, minHeight: 42 },
  badge: { fontSize: 11, fontWeight: '700' },
  removeBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

  empty: { fontSize: 12, textAlign: 'center', paddingVertical: 20, lineHeight: 19 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  chipText: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  chipCount: { fontSize: 10, fontWeight: '700', lineHeight: 14 },

  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth,
    marginTop: 4,
  },
  addBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  ghost: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
    minHeight: 48,
    paddingVertical: 13,
  },
  ghostText: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 48,
    paddingVertical: 13,
  },
  doneText: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
})
