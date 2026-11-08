import React, { useState } from 'react'
import {
  Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useDaily } from '@/store/daily'

interface Props {
  visible: boolean
  onClose: () => void
}

/**
 * Editing the day's list.
 *
 * The four the app starts with are a guess at what a day holds, not a ruling
 * on it — someone keeping a fast, or a particular wird, or nothing but the
 * prayers, is better served by their own list. So every row can be renamed,
 * moved or taken out, and anything can be added.
 */
export function ChecklistEditor({ visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const { tasks, addTask, renameTask, removeTask, moveTask, restoreDefaults } = useDaily()

  const [draft, setDraft] = useState('')

  const add = () => {
    addTask(draft)
    setDraft('')
  }

  const confirmRemove = (id: string, label: string) => {
    Alert.alert(
      'حذف «' + label + '»؟',
      'سيختفي من قائمة اليوم. يمكنك إضافته مرة أخرى في أي وقت.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: () => removeTask(id) },
      ]
    )
  }

  const confirmRestore = () => {
    Alert.alert(
      'استعادة القائمة الأصلية؟',
      'سيعود الأربعة الأصليون، وما أضفته سيُحذف.',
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
                أضِف ما يخصّك، واحذف ما لا يلزمك
              </Text>
            </View>
          </View>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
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
                    ٥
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
                القائمة فارغة. أضِف أول شيء تريد أن تحافظ عليه كل يوم.
              </Text>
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
              placeholder="أضِف شيئًا… مثلاً: صيام الاثنين"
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
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', padding: 16, paddingTop: 10, borderWidth, gap: 8 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'right' },
  sub: { fontSize: 11, marginTop: 2, textAlign: 'right' },

  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 8, paddingBottom: 2 },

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
