import React, { useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HeaderAction } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { ReadingSoundControl } from '@/components/ReadingSound'
import { useReadingPrefs, useReadingStyle } from '@/store/readingPrefs'
import { READING_SIZES, VINTAGE, VINTAGE_FONTS, VINTAGE_TYPE } from '@/theme/vintage'

/** «Aa» in a reading page's header: how big the text is. */
export function ReadingPrefsAction() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <HeaderAction icon="textSize" onPress={() => setOpen(true)} />
      {open ? <ReadingPrefsSheet onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** The sheet itself, for a page with a button of its own. */
export function ReadingPrefsSheet({ onClose }: { onClose: () => void }) {
  const { size, setSize } = useReadingPrefs()
  const r = useReadingStyle()

  return (
    <PaperSheet title="حجم الخط" onClose={onClose}>
      {/* The change shows here at once, before the sheet is closed. */}
      <Text style={[s.preview, { fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: r.lineHeight, color: r.color }]}>
        الحمد لله الذي بنعمته تتم الصالحات.
      </Text>

      <View style={s.row}>
        {READING_SIZES.map((x) => {
          const on = size === x.key
          return (
            <PressableScale key={x.key} onPress={() => setSize(x.key)} haptic="Light" scaleTo={0.94} style={s.choiceWrap}>
              <View style={[s.choice, { borderColor: on ? VINTAGE.control : VINTAGE.divider, backgroundColor: on ? VINTAGE.control : 'transparent' }]}>
                {/* Each size shown at its own size, so it is picked by eye. */}
                <Text style={[s.sample, { fontSize: x.size, color: on ? VINTAGE.paper : VINTAGE.control }]}>أ</Text>
                <Text style={[s.choiceTxt, { color: on ? VINTAGE.paper : VINTAGE.control }]}>{x.label}</Text>
              </View>
            </PressableScale>
          )
        })}
      </View>
    </PaperSheet>
  )
}

/** The soft sound under the reading: on or off, and how loud. */
export function ReadingSoundSheet({ onClose }: { onClose: () => void }) {
  return (
    <PaperSheet title="صوت مع القراءة" onClose={onClose}>
      <View style={s.sound}>
        <ReadingSoundControl look={SOUND_LOOK} />
      </View>
    </PaperSheet>
  )
}

const SOUND_LOOK = { text: VINTAGE.ink, accent: VINTAGE.control, track: VINTAGE.divider, fill: 'transparent', rim: VINTAGE.control }

/** The frosted sheet the reading page's settings rise on. */
function PaperSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.overlay} onPress={onClose}>
        <Pressable style={[s.sheet, { paddingBottom: 18 + insets.bottom }]} onPress={() => {}}>
          {/* Glass: the page frosted behind it, a milky veil, a shine along the top. */}
          <BlurView
            intensity={40}
            tint="light"
            experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, s.veil]} />
          <LinearGradient
            colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']}
            style={[StyleSheet.absoluteFill, s.shine]}
            pointerEvents="none"
          />
          <View style={s.grip} />
          <Text style={s.title}>{title}</Text>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(29,22,11,0.25)' },
  sheet: {
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
    paddingHorizontal: 22, paddingTop: 10,
  },
  veil: { backgroundColor: 'rgba(242,235,216,0.6)' },
  shine: { height: 60 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: VINTAGE.divider, marginBottom: 10 },
  title: { fontFamily: VINTAGE_FONTS.amiriBold, ...VINTAGE_TYPE.section, color: VINTAGE.control, textAlign: 'center' },
  preview: { textAlign: 'center', writingDirection: 'rtl', marginVertical: 16 },
  row: { flexDirection: 'row', gap: 8 },
  sound: { marginVertical: 16 },
  choiceWrap: { flex: 1 },
  choice: { alignItems: 'center', justifyContent: 'flex-end', borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 4, minHeight: 74 },
  sample: { fontFamily: VINTAGE_FONTS.amiriBold, lineHeight: 40 },
  choiceTxt: { fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 13 },
})
