import { Platform } from 'react-native'

/**
 * Returns true on Android devices likely to struggle with BlurView.
 * On low-end devices, use solid surfaceSolid color instead of glass blur.
 *
 * Heuristic: Android API < 31 (Android 12) lacks renderEffect blur support
 * and may fall back to a slow software path. You can refine this by reading
 * expo-device's totalMemory if needed.
 */
export function useLowEndDevice(): boolean {
  if (Platform.OS !== 'android') return false
  // API level is available as a number on Android
  const api = (Platform as any).Version as number
  return typeof api === 'number' && api < 31
}
