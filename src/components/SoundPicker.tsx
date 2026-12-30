import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { createAudioPlayer, type AudioStatus } from 'expo-audio'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ADHAN_KEYS, adhanFor, isAdhanKey, SOUND_PREVIEW, soundFor, soundOptions } from '@/sounds'
import { askDownload } from '@/downloadConsent'
import { adhanUrl, deleteAdhan, downloadAdhan, remoteAdhan, savedAdhan } from '@/services/adhanFiles'
import { nativeAlarmFiles, previewReminder, syncReminders } from '@/reminders'
import { useReminders } from '@/store/reminders'
import { areRemindersSupported } from '@/notifications'
import { volumeOf } from '@/store/reminders'
import type { SoundKey } from '@/store/reminders'

const PLAYBACK_STATUS_UPDATE = 'playbackStatusUpdate'

/** The first row for a single prayer: no voice of its own. */
const SAME = 'same'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  kind: SoundKey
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
 *
 * Some adhans are on R2 rather than in the app: heard from there, and
 * downloaded once when chosen. One becomes the choice only when it is whole
 * on the phone, so the adhan never depends on a connection. A single
 * prayer has the same list — Fajr with its own adhan on top — and a row to
 * follow the shared voice.
 */
export function SoundPicker({ kind, title, visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const sounds = useReminders((st) => st.sound)
  const setSound = useReminders((st) => st.setSound)
  const [playing, setPlaying] = useState<string | null>(null)

  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null)
  const subRef = useRef<{ remove: () => void } | null>(null)

  const adhan = isAdhanKey(kind)
  /** One prayer's sheet rather than the shared voice's. */
  const single = adhan && kind !== 'adhan'
  /** Only Fajr has a level apart from the adhan's. */
  const level = kind === 'fajr' ? 'fajr' : isAdhanKey(kind) ? 'adhan' : kind
  const options = [
    ...(single ? [{ id: SAME, label: 'زي الصوت الأساسي', place: adhanFor('adhan', sounds).label }] : []),
    ...soundOptions(kind, nativeAlarmFiles()),
  ]
  const currentId = single && !sounds[kind]
    ? SAME
    : adhan ? adhanFor(kind, sounds).id : soundFor(kind, sounds[kind]).id
  /** How far each download has got, 0 to 1; -1 for one that did not finish. */
  const [loads, setLoads] = useState<Record<string, number>>({})
  /** The last one tapped: a download finishing after another choice does not take it back. */
  const wanted = useRef<string | null>(null)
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

  const choose = async (id: string) => {
    const remote = remoteAdhan(id)
    if (remote && !savedAdhan(id)) {
      if (loads[id] >= 0) return
      if (!(await askDownload({ what: `أذان «${remote.label}»`, url: adhanUrl(remote) }))) return
      wanted.current = id
      setLoads((l) => ({ ...l, [id]: 0 }))
      downloadAdhan(id, (f) => setLoads((l) => ({ ...l, [id]: f })))
        .then(() => {
          setLoads(({ [id]: _done, ...rest }) => rest)
          if (wanted.current === id) use(id)
        })
        .catch(() => setLoads((l) => ({ ...l, [id]: -1 })))
      return
    }
    wanted.current = id
    use(id)
  }

  const use = (id: string) => {
    setSound(kind, id === SAME ? undefined : id)
    // Rebuilt straight away: what is already booked with the system still
    // names the old recording, and nothing would change until next launch.
    void syncReminders()
  }

  /** Takes a downloaded adhan off the phone; offered only for one no prayer is using. */
  const remove = (id: string) => {
    if (playing === id) stop()
    deleteAdhan(id)
    setLoads((l) => ({ ...l }))
  }

  /** Plays a recording here, or stops it if it is the one already going. */
  const hear = (id: string) => {
    const wasPlaying = playing === id
    stop()
    if (wasPlaying) return

    const real = id === SAME ? adhanFor('adhan', sounds).id : id
    const remote = remoteAdhan(real)
    const source = remote ? { uri: savedAdhan(real) ?? adhanUrl(remote) } : SOUND_PREVIEW[real]
    if (!source) return

    try {
      const player = createAudioPlayer(source)
      playerRef.current = player
      // Played here, on the media volume — so it is scaled by the level the
      // reminder is set to, and turning it down is heard here too.
      try { player.volume = volumeOf(level, useReminders.getState().volume) } catch { /* older runtime */ }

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
              const picked = option.id === currentId
              const remote = remoteAdhan(option.id)
              const saved = !!remote && !!savedAdhan(option.id)
              const load = loads[option.id]
              const inUse = ADHAN_KEYS.some((key) => adhanFor(key, sounds).id === option.id)
              const under = load >= 0
                ? `بيتحمّل… ${toArabicNum(Math.round(load * 100))}٪`
                : load === -1
                  ? 'التحميل ما كملش — اضغط تاني'
                  : [option.place, remote ? (saved ? 'متحمّل على الموبايل' : 'اضغط لتحميله') : null].filter(Boolean).join(' · ')
              const sounding = playing === option.id
              return (
                <PressableScale
                  key={option.id}
                  onPress={() => void choose(option.id)}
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
                        ) : remote && !saved ? (
                          <Icon name="download" size={16} color={colors.textSecondary} />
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
                      {under ? (
                        <Text style={[s.place, { color: load === -1 ? colors.warning : colors.textSecondary }]}>
                          {under}
                        </Text>
                      ) : null}
                    </View>

                    {saved && !inUse ? (
                      <Pressable
                        onPress={() => remove(option.id)}
                        hitSlop={8}
                        accessibilityLabel={`امسح ${option.label} من الموبايل`}
                        style={[s.tryBtn, { borderRadius: radius.sm, borderColor: colors.borderControl, backgroundColor: colors.surfaceSolid }]}
                      >
                        <Icon name="trash" size={15} color={colors.textSecondary} />
                      </Pressable>
                    ) : null}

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
                void (isAdhanKey(kind) ? previewReminder('adhan', kind === 'fajr' ? 'fajr' : 'adhan', kind) : previewReminder(kind))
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
            {adhan
              ? 'الأذان اللي بيتحمّل بينزل مرة واحدة، وبعدها يشتغل من غير نت.'
              : 'الأصوات الطويلة مقتطعة إلى ٢٥ ثانية — وهو أطول ما يسمح به الهاتف لصوت الإشعار.'}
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
