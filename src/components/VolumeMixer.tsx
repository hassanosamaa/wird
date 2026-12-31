import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useReminders, volumeOf, MIN_LEVEL, type VolumeKey } from '@/store/reminders'
import { useMorningRecitation } from '@/store/morningRecitation'
import { useFajrTawashih, useMaghribIbtihalat } from '@/store/fajrTawashih'
import { syncReminders, previewLevel, nativeLevels, type PreviewKind } from '@/reminders'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Every sound the reader can set, each with what is tried at its level: a
 * reminder's voice, or one of the two recitations ('morning', 'ayah').
 */
const CHANNELS: { key: VolumeKey; kind: PreviewKind; label: string; icon: IconName; what: string }[] = [
  { key: 'adhan', kind: 'adhan', label: 'الأذان', icon: 'mosque',
    what: 'أذان كامل في الظهر والعصر والمغرب والعشاء' },
  { key: 'fajr', kind: 'adhan', label: 'الفجر', icon: 'fajr',
    what: 'أذان الفجر لوحده، تخفّضه عشان ما يصحّيش حد' },
  { key: 'dua', kind: 'dua', label: 'الدعاء بعد الأذان', icon: 'heart',
    what: '«اللهم ربَّ هذه الدعوة التامة» أول ما الأذان يخلص' },
  { key: 'salawat', kind: 'salawat', label: 'الصلاة على النبي ﷺ', icon: 'heart',
    what: 'صوت قصير، كذا مرة في اليوم' },
  { key: 'azkar', kind: 'azkar', label: 'الأذكار', icon: 'beads',
    what: 'استغفار وصلاة على النبي ﷺ وأذكار تانية، كل واحد بصوته' },
  { key: 'qiyam', kind: 'qiyam', label: 'القيام', icon: 'moon',
    what: 'منبّه يصحّيك لقيام الليل' },
  { key: 'morning', kind: 'morning', label: 'ورد الصبح بصوت الشيخ البنا', icon: 'sun',
    what: 'سورة تشتغل لوحدها كل يوم الصبح في الساعة اللي تختارها' },
  { key: 'tawashih', kind: 'tawashih', label: 'تواشيح الفجر', icon: 'fajr',
    what: 'تواشيح قبل أذان الفجر، تخلص مع الأذان، وبتشتغل من غير نت' },
  { key: 'ibtihalat', kind: 'ibtihalat', label: 'ابتهالات قبل المغرب', icon: 'sun',
    what: 'ابتهالات قبل أذان المغرب، تخلص مع الأذان، وبتشتغل من غير نت' },
  { key: 'ayah', kind: 'ayah', label: 'آيات في يومك', icon: 'book',
    what: 'آية على حسب حالك كذا مرة في اليوم، بصوت القارئ' },
]

/** Whether a channel rings at all: its reminder on, and the dawn adhan not silenced on its own. */
function useChannelOn(key: VolumeKey, kind: PreviewKind) {
  const on = useReminders((s) =>
    kind === 'ayah' ? s.ayahEnabled
      // It follows the adhan, so with the adhan off it is never heard.
      : kind === 'dua' ? s.duaAfterAdhan && s.adhan.enabled
      : kind === 'morning' || kind === 'tawashih' || kind === 'ibtihalat' ? false : s[kind].enabled)
  const morningOn = useMorningRecitation((s) => s.enabled)
  const tawashihOn = useFajrTawashih((s) => s.enabled)
  const ibtihalatOn = useMaghribIbtihalat((s) => s.enabled)
  const fajrOff = useReminders((s) => s.fajrOff)
  if (kind === 'morning') return morningOn
  if (kind === 'tawashih') return tawashihOn
  if (kind === 'ibtihalat') return ibtihalatOn
  return key === 'fajr' ? on && !fajrOff : on
}

/** Turns one channel on or off, from its switch under the bar. */
export function setChannelOn(key: VolumeKey, kind: PreviewKind, on: boolean) {
  const st = useReminders.getState()
  if (kind === 'morning') {
    useMorningRecitation.getState().setEnabled(on)
  } else if (kind === 'tawashih') {
    // Its card downloads the recording as soon as it is on (FajrTawashihRow).
    useFajrTawashih.getState().setEnabled(on)
  } else if (kind === 'ibtihalat') {
    useMaghribIbtihalat.getState().setEnabled(on)
  } else if (kind === 'ayah') {
    st.setAyahEnabled(on)
  } else if (kind === 'dua') {
    st.setDuaAfterAdhan(on)
    if (on && !st.adhan.enabled) st.set('adhan', { enabled: true })
  } else if (key === 'fajr') {
    st.setFajrOff(!on)
    // Asking for the dawn adhan with the adhan off turns the adhan on too.
    if (on && !st.adhan.enabled) st.set('adhan', { enabled: true })
  } else {
    st.set(kind, { enabled: on })
  }
  void syncReminders()
}

/** The words on top of the page: how the bars work, and the ⓘ for the rest. */
export function MixerIntro() {
  const { colors, radius } = useTokens()
  const levelsOk = nativeLevels()
  const [info, setInfo] = useState(false)
  return (
    <View style={s.intro}>
      <View style={s.topRow}>
        <Text style={[s.sub, { color: colors.textSecondary }]}>
          كل تنبيه في كارت لوحده: شغّله أو اقفله، اسحب الشريط لعلو الصوت، واختار صوته.
        </Text>
        <Pressable onPress={() => setInfo((v) => !v)} hitSlop={8} accessibilityLabel="معلومات">
          <View style={[s.info, { borderColor: alpha(colors.primary, 0.6), backgroundColor: info ? alpha(colors.primary, 0.15) : 'transparent' }]}>
            <Text style={[s.infoTxt, { color: colors.primary }]}>i</Text>
          </View>
        </Pressable>
      </View>
      {info || !levelsOk ? (
        <Text style={[s.note, { color: levelsOk ? colors.textSecondary : colors.warning, borderColor: colors.border, borderRadius: radius.md }]}>
          {levelsOk
            ? 'التذكير بيرن على صوت المنبّه حتى لو الموبايل صامت، وبعد ما يخلص الصوت بيرجع زي ما كان.'
            : 'التحكم في العلو محتاج نسخة ١١ من التطبيق أو أحدث — نزّلها عشان يشتغل.'}
        </Text>
      ) : null}
    </View>
  )
}

/**
 * One reminder, whole, in one card: its head (icon, name, what it is, level,
 * switch), the volume line, and under them whatever else belongs to it — the
 * voice, the warning before the adhan, the hour, how many times a day.
 */
export function ReminderCard({ vkey, children, volume = true, note, onToggle }: {
  vkey: VolumeKey
  children?: React.ReactNode
  /** The level line; off where the platform has no say over loudness. */
  volume?: boolean
  /** A small warning under the level line, e.g. that it needs a newer build. */
  note?: string
  /** Takes the switch over, for a card with something to do before it is on. */
  onToggle?: (on: boolean) => void
}) {
  const c = CHANNELS.find((x) => x.key === vkey)!
  const { colors, radius } = useTokens()
  const on = useChannelOn(c.key, c.kind)
  const level = useReminders((s) => volumeOf(c.key, s.volume))
  const pct = Math.round(level * 100)
  return (
    <View style={s.cardIn}>
      <View style={s.row}>
        <View style={[s.tile, { borderColor: alpha(colors.primary, on ? 0.5 : 0.2), backgroundColor: alpha(colors.primary, on ? 0.14 : 0.06), borderRadius: radius.md }]}>
          <Icon name={c.icon} size={17} color={on ? colors.primary : colors.textSecondary} />
        </View>
        <View style={[s.flex, { opacity: on ? 1 : 0.6 }]}>
          <Text style={[s.title, { color: colors.textPrimary }]}>{c.label}</Text>
          <Text style={[s.what, { color: colors.textSecondary }]}>{c.what}</Text>
        </View>
        {volume ? (
          <Text style={[s.pct, { color: on ? colors.primary : colors.textSecondary }]}>{toArabicNum(pct)}٪</Text>
        ) : null}
        <Pressable
          onPress={() => (onToggle ? onToggle(!on) : setChannelOn(c.key, c.kind, !on))}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          accessibilityLabel={c.label}
        >
          <View style={[s.pill, { backgroundColor: on ? colors.primary : alpha(colors.textSecondary, 0.35) }]}>
            {/* Mirrored like the app's other switches: on sits at the end. */}
            <View style={[s.knob, on ? s.knobOff : s.knobOn]} />
          </View>
        </Pressable>
      </View>

      {on && volume ? <VolumeLine vkey={c.key} kind={c.kind} label={c.label} /> : null}
      {on && volume && note ? (
        <Text style={[s.cardNote, { color: colors.warning }]}>{note}</Text>
      ) : null}
      {on && children ? <View style={[s.extras, { borderTopColor: colors.separator }]}>{children}</View> : null}
    </View>
  )
}

function VolumeLine({ vkey: volumeKey, kind, label }: { vkey: VolumeKey; kind: PreviewKind; label: string }) {
  const { colors } = useTokens()
  const level = useReminders((s) => volumeOf(volumeKey, s.volume))
  const setVolume = useReminders((s) => s.setVolume)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Leaving the page before the finger has rested still books the new level;
  // only the sample is skipped.
  useEffect(() => () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    void syncReminders()
  }, [])
  const [w, setW] = useState(0)

  /* Set now, heard once the finger has rested: a run of taps or a drag plays it once. */
  const change = (v: number) => {
    const next = Math.round(Math.max(MIN_LEVEL, Math.min(1, v)) * 20) / 20
    if (next !== volumeOf(volumeKey, useReminders.getState().volume)) setVolume(volumeKey, next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void syncReminders()
      previewLevel(kind, volumeKey)
    }, 700)
  }

  /*
   * The bar fills from its start (the right, in Arabic). x is physical, from
   * the left, so the level is what is left of the bar past the finger.
   * Sideways only: a drag that starts upward is the page scrolling, let go.
   */
  const atX = (x: number) => (w > 0 ? MIN_LEVEL + (1 - Math.max(0, Math.min(w, x)) / w) * (1 - MIN_LEVEL) : level)
  const changeRef = useRef(change)
  changeRef.current = change
  const atRef = useRef(atX)
  atRef.current = atX
  const gesture = useMemo(
    () => Gesture.Exclusive(
      Gesture.Pan()
        .activeOffsetX([-6, 6])
        .failOffsetY([-10, 10])
        .onUpdate((e) => changeRef.current(atRef.current(e.x)))
        .runOnJS(true),
      Gesture.Tap().onEnd((e) => changeRef.current(atRef.current(e.x))).runOnJS(true),
    ),
    [],
  )
  const frac = Math.max(0, Math.min(1, (level - MIN_LEVEL) / (1 - MIN_LEVEL)))

  return (
    <View style={s.row}>
      <RoundBtn sign="−" disabled={level <= MIN_LEVEL} onPress={() => change(level - 0.1)} />
      <GestureDetector gesture={gesture}>
        <View
          style={s.trackHit}
          onLayout={(e) => setW(e.nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel={`علو ${label}`}
          accessibilityValue={{ min: 10, max: 100, now: Math.round(level * 100) }}
        >
          <View style={[s.track, { backgroundColor: alpha(colors.textSecondary, 0.2) }]}>
            <View style={[s.fill, { width: `${frac * 100}%`, backgroundColor: colors.primary }]} />
          </View>
          <View
            pointerEvents="none"
            style={[s.thumb, { start: Math.max(0, frac * w - 8), backgroundColor: colors.primary, borderColor: colors.surfaceSolid }]}
          />
        </View>
      </GestureDetector>
      <RoundBtn sign="+" disabled={level >= 1} onPress={() => change(level + 0.1)} />
      <Pressable onPress={() => previewLevel(kind, volumeKey)} hitSlop={6} accessibilityLabel={`جرّب ${label}`}>
        {({ pressed }) => (
          <View style={[s.play, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
            <Icon name="play" size={14} color={colors.textOnPrimary} />
          </View>
        )}
      </Pressable>
    </View>
  )
}

/** − quieter / + louder, a tenth at a time. */
function RoundBtn({ sign, onPress, disabled }: { sign: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}>
      {({ pressed }) => (
        <View
          style={[
            s.round,
            {
              borderColor: colors.borderControl,
              backgroundColor: pressed ? alpha(colors.primary, 0.2) : 'transparent',
              opacity: disabled ? 0.4 : 1,
            },
          ]}
        >
          <Text style={[s.roundTxt, { color: colors.textPrimary }]}>{sign}</Text>
        </View>
      )}
    </Pressable>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  intro: { gap: 10, marginBottom: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sub: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: 'left' },
  info: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  infoTxt: { fontSize: 14, fontWeight: '800', lineHeight: 17 },
  note: { fontSize: 11.5, lineHeight: 18, textAlign: 'left', borderWidth: StyleSheet.hairlineWidth, padding: 10 },
  cardIn: { padding: 12, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tile: { width: 38, height: 38, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  what: { fontSize: 11, lineHeight: 16, marginTop: 1, textAlign: 'left' },
  pct: { fontSize: 14, fontWeight: '800', minWidth: 38, textAlign: 'center' },
  pill: { width: 42, height: 24, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-start' },
  knobOff: { alignSelf: 'flex-end' },
  round: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  roundTxt: { fontSize: 17, fontWeight: '600', lineHeight: 21 },
  trackHit: { flex: 1, height: 34, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 3 },
  thumb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 2, top: 9 },
  play: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  cardNote: { fontSize: 11, lineHeight: 16, textAlign: 'left', marginTop: -6 },
  extras: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4, gap: 2 },
})
