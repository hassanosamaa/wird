import React, { useRef, useState } from 'react'
import {
  ActivityIndicator, Modal, Share, StyleSheet, Text, View,
  type ViewInstance,
} from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'

type SharingModule = typeof import('expo-sharing')

/**
 * expo-sharing binds its native module as the module loads, and that throws
 * where the module is absent rather than returning something inert. Requiring
 * it on demand keeps this card usable — it just falls back to the text sheet.
 */
function loadSharing(): SharingModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as SharingModule
  } catch {
    return null
  }
}

export interface ShareAyah {
  text: string
  numberInSurah: number
  surahName: string
}

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  ayah: ShareAyah | null
  visible: boolean
  onClose: () => void
}

/**
 * Shows an ayah as a card that can go out either as an image or as plain
 * text. The card on screen is the thing that gets captured, so what the user
 * previews is exactly what they send.
 */
export function AyahShareCard({ ayah, visible, onClose }: Props) {
  const { colors, radius, typography } = useTokens()
  // As in the reader: a ref to a View holds a ViewInstance under RN 0.88,
  // and that is also what view-shot captures.
  const cardRef = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)

  const plainText = ayah
    ? `${ayah.text}\n\n﴿ ${ayah.surahName} : ${toArabicNum(ayah.numberInSurah)} ﴾`
    : ''

  const shareImage = async () => {
    if (!cardRef.current || busy) return
    setBusy(true)
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 })
      // Falls back to the text sheet wherever no share dialog is available.
      const Sharing = loadSharing()
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'مشاركة الآية',
        })
      } else {
        await Share.share({ message: plainText })
      }
    } catch {
      // A failed capture should not leave the user with a dead button.
      await Share.share({ message: plainText }).catch(() => {})
    } finally {
      setBusy(false)
    }
  }

  const shareText = async () => {
    if (busy) return
    await Share.share({ message: plainText }).catch(() => {})
  }

  return (
    <Modal
      visible={visible && ayah != null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}>
        <View style={s.sheet}>
          {/* Captured region — kept free of buttons so none of the chrome
              ends up in the exported image. */}
          <View
            ref={cardRef}
            collapsable={false}
            style={[
              s.card,
              {
                backgroundColor: colors.quranPaper,
                borderColor: colors.quranPaperBorder,
                borderRadius: radius.lg,
              },
            ]}
          >
            <View
              style={[
                s.cardFrame,
                { borderColor: alpha(colors.quranOrnament, 0.35), borderRadius: radius.md },
              ]}
            >
              <Text
                style={[
                  s.ayahText,
                  {
                    color: colors.quranText,
                    fontFamily: typography.arabicQuran,
                    fontSize: 24,
                    lineHeight: 24 * 2.1,
                  },
                ]}
              >
                {ayah?.text}
              </Text>

              <View style={[s.rule, { backgroundColor: alpha(colors.quranOrnament, 0.3) }]} />

              <Text style={[s.caption, { color: colors.quranOrnament }]}>
                {ayah ? `${ayah.surahName} · الآية ${toArabicNum(ayah.numberInSurah)}` : ''}
              </Text>
            </View>
          </View>

          <View style={s.actions}>
            <ShareBtn
              icon="share"
              label={busy ? 'جارٍ التجهيز…' : 'مشاركة كصورة'}
              onPress={shareImage}
              disabled={busy}
              primary
            />
            <ShareBtn icon="book" label="مشاركة كنص" onPress={shareText} disabled={busy} />
            <ShareBtn icon="x" label="إغلاق" onPress={onClose} disabled={busy} />
          </View>

          {busy ? (
            <ActivityIndicator color={colors.primary} style={s.spinner} />
          ) : null}
        </View>
      </View>
    </Modal>
  )
}

function ShareBtn({
  icon, label, onPress, disabled, primary = false,
}: {
  icon: IconName
  label: string
  onPress: () => void
  disabled?: boolean
  primary?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96} disabled={disabled}>
      <View
        style={[
          s.btn,
          {
            backgroundColor: primary ? colors.primary : colors.surface,
            borderColor: primary ? colors.primary : colors.border,
            borderRadius: radius.md,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <Icon
          name={icon}
          size={17}
          color={primary ? colors.textOnPrimary : colors.textPrimary}
        />
        <Text
          style={[
            s.btnText,
            { color: primary ? colors.textOnPrimary : colors.textPrimary },
          ]}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 420, gap: 14 },

  card: { padding: 10, borderWidth: StyleSheet.hairlineWidth },
  cardFrame: { padding: 20, borderWidth: StyleSheet.hairlineWidth },
  ayahText: { textAlign: 'center', writingDirection: 'rtl' },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: 16 },
  caption: { fontSize: 12, textAlign: 'center', fontWeight: '600' },

  actions: { gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  btnText: { fontSize: 14, fontWeight: '700' },

  spinner: { position: 'absolute', alignSelf: 'center', top: '45%' },
})
