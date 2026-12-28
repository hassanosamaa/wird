import { AppState, Linking, Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Updates from 'expo-updates'
import { alertOpen, showAlert } from '@/components/AppAlert'

/**
 * «في تحديث جديد»: told as the app opens, so nobody has to go looking.
 *
 * Two kinds. An update of the app's own code comes over the air: the reader
 * is asked before any of it is downloaded, and once it is down «حدّث دلوقتي»
 * is only the app reopening on it; «بعدين» then leaves it for the next start,
 * when it takes over by itself. (app.json keeps expo-updates from fetching it
 * unasked at launch.) A new build has to come from Google Play: its button opens the
 * app's page there.
 */

/**
 * The version live on Google Play. Raise it only once a release has reached
 * everyone there, then publish over the air to the older versions too: that
 * is how a phone still on one learns of it.
 */
const STORE_VERSION = '1.1.0'

const PACKAGE = 'com.islamicaudio.library'
const STORE_ASKED = 'islamic-store-update-asked'
const OTA_DECLINED = 'islamic-ota-update-declined'
/** «بعدين» to an update, of either kind, holds this long. */
const STORE_AGAIN_MS = 3 * 24 * 60 * 60 * 1000
/** Clear of the opening picture, and of the first page drawing. */
const FIRST_LOOK_MS = 3000
/** Android keeps an app alive for days: coming back to it after this looks again. */
const LOOK_AGAIN_MS = 3 * 60 * 60 * 1000
/** Longer than any store waits before writing (see debouncedStorage). */
const SETTLE_MS = 900

/** Whether version `a` comes before `b`: «1.0.0» before «1.1.0», «1.9.0» before «1.10.0». */
export function isOlder(a: string, b: string): boolean {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0)
    if (d !== 0) return d < 0
  }
  return false
}

function installedVersion(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-application') as { nativeApplicationVersion?: string | null }).nativeApplicationVersion ?? null
  } catch {
    return null
  }
}

/** Reopens the app on the update already brought down. */
function reopen() {
  setTimeout(() => {
    Updates.reloadAsync().catch(() => {
      showAlert('التحديث هيشتغل المرة الجاية', 'اقفل التطبيق خالص وافتحه تاني، وهتلاقيه اتحدّث.', [{ text: 'تمام' }])
    })
  }, SETTLE_MS)
}

/** An update over the air waiting on the server; its id, or null when there is none. Downloads nothing. */
async function findUpdate(): Promise<string | null> {
  if (__DEV__ || !Updates.isEnabled) return null
  const found = await Updates.checkForUpdateAsync()
  if (!found.isAvailable) return null
  return found.manifest.id ?? 'update'
}

/** Whether «بعدين» was said to this very update in the last three days. */
async function otaDeclined(id: string): Promise<boolean> {
  const [was, at] = (await AsyncStorage.getItem(OTA_DECLINED))?.split('|') ?? []
  return was === id && Date.now() - Number(at) < STORE_AGAIN_MS
}

/** Whether to tell of the newer build on Google Play: an older one here, and not told these three days. */
async function storeDue(): Promise<boolean> {
  if (Platform.OS !== 'android') return false
  const here = installedVersion()
  if (!here || !isOlder(here, STORE_VERSION)) return false
  const asked = Number(await AsyncStorage.getItem(STORE_ASKED)) || 0
  return Date.now() - asked > STORE_AGAIN_MS
}

function openStore() {
  Linking.openURL(`market://details?id=${PACKAGE}`)
    .catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`))
    .catch(() => {})
}

/** Looks for an update as the app opens, and on coming back to it after hours away. */
export function startUpdatePrompt(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  let lookedAt = 0
  let looking = false
  let stopped = false
  /** The update «بعدين» was said to: not asked about twice in one run. */
  let told: string | null = null

  // Another dialog up, or the reader elsewhere: it waits its turn.
  const whenClear = (tell: () => void) => {
    if (stopped) return
    if (alertOpen() || AppState.currentState !== 'active') timer = setTimeout(() => whenClear(tell), 2500)
    else tell()
  }

  /** Agreed to: brought down, then the app reopens on it when the reader likes. */
  const bring = async () => {
    try {
      await Updates.fetchUpdateAsync()
    } catch {
      told = null
      whenClear(() => showAlert('التحديث ما كملش', 'اتأكد من النت، وهنسألك تاني لما تفتح التطبيق.', [{ text: 'تمام' }]))
      return
    }
    whenClear(() => showAlert(
      'التحديث نزل وجاهز',
      'تحب تشغّله دلوقتي؟ التطبيق هيقفل ويفتح لوحده في ثواني.',
      [{ text: 'بعدين', style: 'cancel' }, { text: 'حدّث دلوقتي', onPress: reopen }],
    ))
  }

  const look = async () => {
    if (looking || stopped) return
    looking = true
    lookedAt = Date.now()
    try {
      // No connection, or a server that does not answer: looked for again next time.
      const id = await findUpdate().catch(() => null)
      if (id) {
        if (id === told || (await otaDeclined(id))) return
        told = id
        whenClear(() => showAlert(
          'في تحديث جديد للتطبيق',
          'تحب نحمّله دلوقتي؟ هينزل بالنت بتاعك، ولما يخلص هنقولك.',
          [
            {
              text: 'بعدين', style: 'cancel',
              onPress: (replaced) => {
                if (replaced) { told = null; return }
                void AsyncStorage.setItem(OTA_DECLINED, `${id}|${Date.now()}`).catch(() => {})
              },
            },
            { text: 'حمّل التحديث', onPress: () => void bring() },
          ],
        ))
        return
      }
      if (await storeDue()) {
        whenClear(() => {
          void AsyncStorage.setItem(STORE_ASKED, String(Date.now())).catch(() => {})
          showAlert(
            'في نسخة جديدة من التطبيق',
            'تحب تحدّث دلوقتي؟ هنفتحلك صفحة التطبيق على Google Play، ودوس هناك على «تحديث».',
            [{ text: 'بعدين', style: 'cancel' }, { text: 'حدّث دلوقتي', onPress: openStore }],
          )
        })
      }
    } catch { /* never in the way of the app opening */ } finally {
      looking = false
    }
  }

  timer = setTimeout(() => void look(), FIRST_LOOK_MS)
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active' && lookedAt && Date.now() - lookedAt > LOOK_AGAIN_MS) void look()
  })
  return () => { stopped = true; app.remove(); if (timer) clearTimeout(timer) }
}
