import React from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { create } from 'zustand'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { LinearGradient } from 'expo-linear-gradient'
import { useFogPalette } from '@/components/ui/FogScope'

/** A dialog's glass, the same in both themes: a dark pane, a pale rim, a sheen along its top. */
const PANE = 'rgba(22,18,14,0.82)'
const RIM = 'rgba(255,255,255,0.22)'
/** «احذف» and the like: red-tinted glass. */
const DANGER = { fill: 'rgba(179,38,30,0.28)', rim: 'rgba(255,138,128,0.85)' }
const DANGER_LIGHT = { fill: 'rgba(179,38,30,0.1)', rim: '#B3261E' }

export interface AlertButton {
  text: string
  style?: 'default' | 'cancel' | 'destructive'
  /** `replaced`: not pressed at all — another dialog took this one's place. */
  onPress?: (replaced?: boolean) => void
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
/** Whether a dialog is up now, so another can wait its turn. */
export const alertOpen = () => !!useAlert.getState().open

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  // One still up is replaced, which answers it «إلغاء»: whoever is waiting on it hears back.
  useAlert.getState().open?.buttons.find((b) => b.style === 'cancel')?.onPress?.(true)
  useAlert.setState({
    open: { title, message, buttons: buttons?.length ? buttons : [{ text: 'حسنًا' }] },
  })
}

export function AppAlertHost() {
  const { open, close } = useAlert()
  const { colors, radius, shadows, isDark } = useTokens()
  // Dark glass in the dark theme; a white card in the light one.
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const pane = isDark ? PANE : colors.surfaceSolid
  const paneRim = isDark ? RIM : colors.border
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
                backgroundColor: pane,
                borderColor: paneRim,
                ...(isDark ? null : shadows.lg),
                borderWidth: 1,
                borderRadius: radius.xl,
                overflow: 'hidden',
              },
            ]}
          >
            <LinearGradient
              colors={isDark ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0)'] : ['rgba(255,255,255,0)', 'rgba(255,255,255,0)']}
              style={[StyleSheet.absoluteFill, { height: 70 }]}
              pointerEvents="none"
            />
            <Text style={[s.title, { color: ON_FOG.text }]}>{open.title}</Text>
            {open.message ? (
              <Text style={[s.message, { color: ON_FOG.muted }]}>{open.message}</Text>
            ) : null}

            <View style={s.buttons}>
              {open.buttons.map((b) => {
                const destructive = b.style === 'destructive'
                const quiet = b.style === 'cancel'
                // Glass buttons, as on «أوسمتي»: the main one gold-tinted, «إلغاء» clear, a deletion red.
                const danger = isDark ? DANGER : DANGER_LIGHT
                const bg = quiet ? FOG_GLASS.fill : destructive ? danger.fill : FOG_GLASS.onFill
                const rim = quiet ? FOG_GLASS.rim : destructive ? danger.rim : FOG_GLASS.onRim
                const fg = ON_FOG.text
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
                          borderWidth: 1,
                          borderColor: rim,
                        },
                      ]}
                    >
                      <Text style={[s.btnText, { color: fg }]}>{b.text}</Text>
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
  btn: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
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
