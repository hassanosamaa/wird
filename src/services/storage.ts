import { Directory, Paths } from 'expo-file-system'

/**
 * Whether this device can keep files at all.
 *
 * In a browser it cannot. `expo-file-system` has no web implementation — the
 * classes it exports there are stubs that warn and do nothing — and because
 * the real `File` and `Directory` constructors call a native `validatePath`
 * the stubs do not have, merely naming a path throws
 * `this.validatePath is not a function` before any download begins.
 *
 * Probed rather than assumed from the platform, so a runtime that lacks the
 * native module for some other reason reports the same thing instead of
 * failing further in with a message about a method nobody has heard of.
 */
let answer: boolean | null = null

export function canStoreFiles(): boolean {
  if (answer != null) return answer
  try {
    // Naming a directory is enough: it is where the stub gives out.
    new Directory(Paths.document)
    answer = true
  } catch {
    answer = false
  }
  return answer
}

/** Why downloading is unavailable, in words worth showing someone. */
export const NO_STORAGE_REASON =
  'التحميل للاستماع بدون إنترنت متاح في تطبيق الهاتف فقط، وليس في المتصفح.'
