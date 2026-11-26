import React from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { create } from 'zustand'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'

export interface AlertButton {
  text: string
  style?: 'default' | 'cancel' | 'destructive'
  onPress?: () => void
}

interface AlertState {
  open: { title: string; message?: string; buttons: AlertButton[] } | null
  close: () => void
}

const useAlert = create<AlertState>((set) => ({
  open: null,
  close: () => set({ open: null }),
}))

/**
 * A drop-in for Alert.alert, drawn in the app's own colours.
 *
 * The phone's dialog is a white box with blue words whatever the app looks
 * like, and it sat in the middle of a dark page. Same arguments, so a call
 * site only changes its name. Needs <AppAlertHost /> mounted once at the root.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  useAlert.setState({
    open: { title, message, buttons: buttons?.length ? buttons : [{ text: 'حسنًا' }] },
  })
}

export function AppAlertHost() {
  const { open, close } = useAlert()
  const { colors, radius, shadows } = useTokens()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const cancel = open?.buttons.find((b) => b.style === 'cancel')
  const press = (b: AlertButton) => {
    close()
    b.onPress?.()
  }

  return (
    <Modal
      visible={!!open}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => (cancel ? press(cancel) : close())}
    >
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.6) }]}
        onPress={() => (cancel ? press(cancel) : undefined)}
      >
        {open ? (
          <Pressable
            onPress={() => {}}
            style={[
              s.card,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: colors.border,
                borderWidth,
                borderRadius: radius.xl,
                ...shadows.lg,
              },
            ]}
          >
            <Text style={[s.title, { color: colors.textPrimary }]}>{open.title}</Text>
            {open.message ? (
              <Text style={[s.message, { color: colors.textSecondary }]}>{open.message}</Text>
            ) : null}

            <View style={s.buttons}>
              {open.buttons.map((b) => {
                const destructive = b.style === 'destructive'
                const quiet = b.style === 'cancel'
                const bg = quiet ? 'transparent' : destructive ? colors.error : colors.primary
                const fg = quiet ? colors.textPrimary : destructive ? '#FFFFFF' : colors.textOnPrimary
                return (
                  <PressableScale
                    key={b.text}
                    onPress={() => press(b)}
                    haptic={destructive ? 'Medium' : 'Light'}
                    scaleTo={0.96}
                    style={s.flex}
                  >
                    <View
                      style={[
                        s.btn,
                        {
                          borderRadius: radius.lg,
                          backgroundColor: bg,
                          borderWidth: quiet ? borderWidth : 0,
                          borderColor: quiet ? colors.border : 'transparent',
                        },
                      ]}
                    >
                      <Text style={[s.btnText, { color: fg }]} numberOfLines={1}>{b.text}</Text>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </Pressable>
        ) : null}
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: { width: '100%', maxWidth: 420, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 16 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'left' },
  message: { fontSize: 14, lineHeight: 22, marginTop: 8, textAlign: 'left' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  flex: { flex: 1 },
  btn: { height: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  btnText: { fontSize: 15, fontWeight: '700' },
})

/**
 * Asks before taking a downloaded recitation off the device — the check mark
 * that shows it is saved sits right where a stray tap lands.
 */
export function confirmRemoveDownload(title: string | undefined, remove: () => void) {
  showAlert(
    'حذف التحميل؟',
    (title ? '«' + title + '» ' : 'المقطع ') + 'هيتمسح من الجهاز ومش هيشتغل من غير نت. تقدر تحمّله تاني في أي وقت.',
    [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: remove },
    ],
  )
}
