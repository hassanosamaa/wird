import React, { useRef, useState } from 'react'
import { Modal, ScrollView, Share, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { VintageButton } from '@/components/BookScreen'
import { Plant } from '@/components/sunan/Plant'
import { refText, SUNAN_TITLE, type Sunnah } from '@/sunan'
import { useTokens } from '@/theme/ThemeProvider'

type SharingModule = typeof import('expo-sharing')

/** expo-sharing on demand, as the ayah share card loads it: where it is missing, the text sheet instead. */
function loadSharing(): SharingModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as SharingModule
  } catch {
    return null
  }
}

/** The sunnah as a picture to send: what is on screen is exactly what goes out. */
export function SunnahShareCard({ sunnah, visible, onClose }: { sunnah: Sunnah; visible: boolean; onClose: () => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  const card = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)
  const message = `${sunnah.name}\n\n${sunnah.text}\n[${refText(sunnah)}]\n\n${SUNAN_TITLE} · رفيق المسلم`
  // The long hadiths a step smaller, so the picture stays a card.
  const size = sunnah.text.length > 260 ? 16 : sunnah.text.length > 150 ? 18 : 21

  const send = async () => {
    if (!card.current || busy) return
    setBusy(true)
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 })
      const Sharing = loadSharing()
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'مشاركة السنة' })
      } else {
        await Share.share({ message })
      }
    } catch {
      await Share.share({ message }).catch(() => {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[s.overlay, { backgroundColor: colors.overlay, padding: spacing.lg }]}>
        <ScrollView style={s.scroll} contentContainerStyle={s.scrollBody} showsVerticalScrollIndicator={false}>
          <View ref={card} collapsable={false} style={[s.card, { backgroundColor: colors.quranPaper }]}>
            <View style={[s.frame, { borderColor: colors.quranOrnament, borderRadius: radius.lg }]}>
              <Plant kind={sunnah.section} stage={3} size={84} />
              <Text style={[s.title, { color: colors.quranOrnament, fontFamily: typography.arabicBookBold }]}>{sunnah.name}</Text>
              <Text style={[s.text, { color: colors.quranText, fontFamily: typography.arabicBook, fontSize: size, lineHeight: size * 1.85 }]}>
                {sunnah.text}
              </Text>
              <Text style={[s.ref, { color: colors.textSecondary, fontSize: typography.caption }]}>{refText(sunnah)}</Text>
              <View style={[s.rule, { backgroundColor: colors.quranOrnament }]} />
              <Text style={[s.ref, { color: colors.quranOrnament, fontSize: typography.caption, fontWeight: '700' }]}>
                {SUNAN_TITLE} · رفيق المسلم
              </Text>
            </View>
          </View>
        </ScrollView>
        <View style={[s.actions, { backgroundColor: colors.surfaceSolid, borderRadius: radius.lg }]}>
          <VintageButton solid icon="share" label={busy ? 'بنجهّز الصورة…' : 'شارك الصورة'} onPress={send} />
          <VintageButton icon="x" label="اقفل" onPress={onClose} />
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', gap: 14 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollBody: { alignItems: 'center' },
  card: { width: '100%', maxWidth: 420, padding: 12 },
  frame: { borderWidth: 1, alignItems: 'center', paddingVertical: 22, paddingHorizontal: 18, gap: 10 },
  title: { fontSize: 24, lineHeight: 42, textAlign: 'center' },
  text: { textAlign: 'center', writingDirection: 'rtl' },
  ref: { textAlign: 'center', writingDirection: 'rtl' },
  rule: { width: 60, height: 1, opacity: 0.5 },
  actions: { gap: 8, padding: 10, width: '100%', maxWidth: 420, alignSelf: 'center' },
})
