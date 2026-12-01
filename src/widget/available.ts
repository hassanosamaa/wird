import { NativeModules, Platform, TurboModuleRegistry } from 'react-native'

/**
 * Whether this build of the app carries the home screen widget's native side.
 *
 * Builds before the widget (versionCode ≤ 13) get the same over-the-air
 * updates, and the widget library throws the moment it is imported where its
 * native module is missing — which would stop the app from opening. So it is
 * never imported at the top of a file: everything widget-related is required
 * only after this says yes.
 */
export function widgetsAvailable(): boolean {
  if (Platform.OS !== 'android') return false
  try {
    return !!(TurboModuleRegistry.get('AndroidWidget') ?? NativeModules.AndroidWidget)
  } catch {
    return false
  }
}
