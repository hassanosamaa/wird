import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { createAudioPlayer, type AudioStatus } from 'expo-audio'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { REMINDER_SOUNDS, SOUND_PREVIEW, soundFor } from '@/sounds'
import { previewReminder, syncReminders } from '@/reminders'
import { useReminders } from '@/store/reminders'
import { areRemindersSupported } from '@/notifications'
import { volumeOf } from '@/store/reminders'
import type { ReminderKind } from '@/store/reminders'

const PLAYBACK_STATUS_UPDATE = 'playbackStatusUpdate'

interface Props {
  kind: ReminderKind
  title: string
  visible: boolean
  onClose: () => void
}

/**
 * Which recording a reminder plays.
 *
 * Each one can be heard two ways, because they answer different questions.
 * Pressing a row's speaker plays it here and now, which is how you tell one
 * muezzin from another. The button underneath sends it as a real
 * notification, which is the only way to find out how it will actually
 * arrive — the volume, the vibration, and whether the phone being on silent
 * will swallow it are the system's business, not ours.
 */
export function SoundPicker({ kind, title, visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const chosen = useReminders((st) => st.sound[kind])
  const setSound = useReminders((st) => st.setSound)
  const [playing, setPlaying] = useState<string | null>(null)

  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null)
  const subRef = useRef<{ remove: () => void } | null>(null)

  const options = REMINDER_SOUNDS[kind]
  const current = soundFor(kind, chosen)
  // With a single recording there is nothing to pick between, so the sheet
  // drops the tick column and says listen rather than choose.
  const several = options.length > 1
  // Inside Expo Go there is nothing to send a notification through.
  const canNotify = areRemindersSupported()

  const stop = useCallback(() => {
    subRef.current?.remove()
    subRef.current = null
    const player = playerRef.current
    playerRef.current = null
    if (player) {
      try { player.pause() } catch { /* already released */ }
      try { player.remove() } catch { /* already released */ }
    }
    setPlaying(null)
  }, [])

  // Nothing should still be playing once the sheet is gone, whether it was
  // dismissed, the screen was left, or the component went away under it.
  useEffect(() => {
    if (!visible) stop()
  }, [visible, stop])
  useEffect(() => stop, [stop])

  const choose = (id: string) => {
    setSound(kind, id)
    // Rebuilt straight away: what is already booked with the system still
    // names the old recording, and nothing would change until next launch.
    void syncReminders()
  }

  /** Plays a recording here, or stops it if it is the one already going. */
  const hear = (id: string) => {
    const wasPlaying = playing === id
    stop()
    if (wasPlaying) return

    const source = SOUND_PREVIEW[id]
    if (!source) return

    try {
      const player = createAudioPlayer(source)
      playerRef.current = player
      // Played here, on the media volume — so it is scaled by the level the
      // reminder is set to, and turning it down is heard here too.
      try { player.volume = volumeOf(kind, useReminders.getState().volume) } catch { /* older runtime */ }

      let finished = false
      subRef.current = player.addListener(
        PLAYBACK_STATUS_UPDATE,
        (status: AudioStatus) => {
          // `didJustFinish` stays true over several updates, so without this
          // guard the sheet would flicker back and forth at the end.
          if (status.didJustFinish && !finished) {
            finished = true
            stop()
          }
        }
      )

      player.play()
      setPlaying(id)
    } catch {
      stop()
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            s.card,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderRadius: radius.lg,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}>
            {title}
          </Text>
          <Text style={[s.hint, { color: colors.textSecondary }]}>
            {several
              ? 'اضغط على السمّاعة لتسمع الصوت قبل أن تختاره'
              : 'اضغط على السمّاعة لتسمع الصوت'}
          </Text>

          <ScrollView
            style={s.list}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.listBody}
          >
            {options.map((option) => {
              const picked = option.id === current.id
              const sounding = playing === option.id
              return (
                <PressableScale
                  key={option.id}
                  onPress={() => choose(option.id)}
                  haptic="Light"
                  scaleTo={0.98}
                >
                  <View
                    style={[
                      s.row,
                      {
                        borderRadius: radius.md,
                        borderColor: picked ? colors.primary : colors.border,
                        backgroundColor: picked
                          ? alpha(colors.primary, 0.1)
                          : colors.surface,
                      },
                    ]}
                  >
                    {several ? (
                      <View style={s.check}>
                        {picked ? (
                          <Icon name="check" size={16} color={colors.primary} />
                        ) : null}
                      </View>
                    ) : null}

                    <View style={s.flex}>
                      <Text
                        style={[
                          s.label,
                          { color: picked ? colors.primary : colors.textPrimary },
                        ]}
                      >
                        {option.label}
                      </Text>
                      {option.place ? (
                        <Text style={[s.place, { color: colors.textSecondary }]}>
                          {option.place}
                        </Text>
                      ) : null}
                    </View>

                    {/* Separate from the row, so hearing one is not the same
                        as choosing it. */}
                    <Pressable
                      onPress={() => hear(option.id)}
                      hitSlop={8}
                      style={[
                        s.tryBtn,
                        {
                          borderRadius: radius.sm,
                          borderColor: sounding ? colors.primary : colors.border,
                          backgroundColor: sounding
                            ? alpha(colors.primary, 0.14)
                            : colors.surfaceSolid,
                        },
                      ]}
                    >
                      <Icon
                        name={sounding ? 'pause' : 'volume'}
                        size={15}
                        color={sounding ? colors.primary : colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                </PressableScale>
              )
            })}
          </ScrollView>

          {/* The other half of the question: not which one, but how it lands. */}
          {canNotify ? (
            <PressableScale
              onPress={() => {
                stop()
                void previewReminder(kind)
              }}
              haptic="Light"
              scaleTo={0.97}
            >
              <View
                style={[
                  s.testBtn,
                  { borderColor: colors.border, borderRadius: radius.md },
                ]}
              >
                <Icon name="bell" size={14} color={colors.textSecondary} />
                <Text style={[s.testText, { color: colors.textSecondary }]}>
                  جرّبه كإشعار حقيقي
                </Text>
              </View>
            </PressableScale>
          ) : null}

          <Text style={[s.note, { color: colors.textSecondary }]}>
            الأصوات الطويلة مقتطعة إلى ٢٥ ثانية — وهو أطول ما يسمح به الهاتف
            لصوت الإشعار.
          </Text>

          <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97}>
            <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تمّ</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, borderWidth: 1, padding: 18 },
  title: { fontWeight: '800', textAlign: 'center' },
  hint: { fontSize: 12, textAlign: 'center', marginTop: 6 },

  list: { marginTop: 14, maxHeight: 300 },
  listBody: { gap: 8, paddingBottom: 2 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderWidth: 1,
  },
  check: { width: 18, alignItems: 'center' },
  flex: { flex: 1, alignItems: 'flex-end' },
  label: { fontSize: 14, fontWeight: '700', textAlign: 'left' },
  place: { fontSize: 11, marginTop: 2, textAlign: 'left' },
  tryBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },

  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    paddingVertical: 10,
    marginTop: 12,
  },
  testText: { fontSize: 12, fontWeight: '600' },

  note: { fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 17 },
  done: { marginTop: 10, paddingVertical: 12, alignItems: 'center' },
  doneText: { fontSize: 14, fontWeight: '800' },
})
