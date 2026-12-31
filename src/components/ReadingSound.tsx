import React, { useCallback, useEffect, useId, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { usePlayer } from '@/contexts/PlayerContext'
import { useScrub } from '@/hooks/useScrub'
import { previewReadingSound, readingOff, readingOn, turnOnReadingSound } from '@/services/readingSound'
import { useReadingSound } from '@/store/readingSound'

const arabic = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/**
 * Placed on a reading page: the soft sound plays while the page is in front.
 * Draws nothing, and is a component so the page itself is not redrawn with the
 * player. `quiet`: a voice of the page's own is being heard.
 */
export function ReadingSound({ quiet = false }: { quiet?: boolean }) {
  const id = useId()
  const focused = useIsFocused()
  const hush = usePlayer().playing || quiet
  useEffect(() => {
    if (focused) readingOn(id, hush)
    else readingOff(id)
  }, [id, focused, hush])
  useEffect(() => () => readingOff(id), [id])
  return null
}

export interface SoundLook {
  text: string
  /** The filled part of the bar, its knob, and the icon while it is on. */
  accent: string
  /** The empty part of the bar. */
  track: string
  fill: string
  rim: string
}

/** The sound's switch and, once it is on, its volume beside it. */
export function ReadingSoundControl({ look, preview = false }: {
  look: SoundLook
  /** Heard for a moment as it is set, where no book is open to hear it over. */
  preview?: boolean
}) {
  const enabled = useReadingSound((s) => s.enabled)
  const volume = useReadingSound((s) => s.volume)
  const progress = useReadingSound((s) => s.progress)
  const setVolume = useReadingSound((s) => s.setVolume)
  const voice = usePlayer().playing
  const hear = useCallback(() => { if (preview && !voice) previewReadingSound() }, [preview, voice])
  const [w, setW] = useState(0)

  const change = (v: number) => {
    setVolume(v)
    hear()
  }
  const bar = useScrub(change, true)
  const toggle = async () => {
    if (enabled) useReadingSound.getState().setEnabled(false)
    else if (await turnOnReadingSound()) hear()
  }

  const at = Math.max(0, Math.min(1, volume))
  const pct = Math.round(at * 100)
  return (
    <View style={[s.wrap, enabled ? null : s.pill, { backgroundColor: look.fill, borderColor: look.rim }]}>
      <PressableScale
        onPress={() => void toggle()}
        haptic="Light"
        scaleTo={0.94}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled, busy: progress != null }}
        accessibilityLabel="صوت هادي مع القراءة"
      >
        <View style={s.toggle}>
          <Icon name={enabled ? 'volumeHigh' : 'volumeOff'} size={20} color={enabled ? look.accent : look.text} />
          {enabled ? null : (
            <Text style={[s.label, { color: look.text }]} maxFontSizeMultiplier={1.2}>
              {progress != null ? `بيتحمّل… ${arabic(Math.round(progress * 100))}٪` : 'شغّل صوت مع القراءة'}
            </Text>
          )}
        </View>
      </PressableScale>
      {enabled ? (
        <>
          <View
            ref={bar.ref}
            {...bar.handlers}
            style={s.hit}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="علو صوت القراءة"
            accessibilityValue={{ min: 0, max: 100, now: pct }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => change(at + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))}
          >
            <View style={[s.track, { backgroundColor: look.track }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
              <View style={[s.level, { width: `${pct}%`, backgroundColor: look.accent }]} />
            </View>
            <View pointerEvents="none" style={[s.knob, { start: at * Math.max(0, w - KNOB), backgroundColor: look.accent }]} />
          </View>
          <Text style={[s.pct, { color: look.text }]} maxFontSizeMultiplier={1.2}>{arabic(pct)}٪</Text>
        </>
      ) : null}
    </View>
  )
}

const KNOB = 18
const HEIGHT = 44

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: HEIGHT, borderWidth: 1, borderRadius: 999, paddingHorizontal: 6 },
  // Off, it is only as wide as its words.
  pill: { alignSelf: 'flex-start' },
  toggle: { minWidth: HEIGHT, height: HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 },
  label: { fontSize: 13, fontWeight: '700' },
  hit: { flex: 1, height: HEIGHT, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  level: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 3 },
  knob: { position: 'absolute', top: (HEIGHT - KNOB) / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2 },
  pct: { minWidth: 46, textAlign: 'center', fontSize: 13, fontWeight: '700' },
})
