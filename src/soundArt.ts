import { Image, type ImageSourcePropType } from 'react-native'
import { Asset } from 'expo-asset'
import { HABIB_ART, SEERAH_ART } from '@/libraryArt'
import { PROPHET_ART } from '@/prophetArt'
import { isHabibSlug } from '@/habibAudio'
import { isSeerahAudioSlug } from '@/seerahAudio'

/** The pictures in assets/bgSounds, shown behind and beside a recitation. */
const ARTS: ImageSourcePropType[] = [
  require('../assets/bgSounds/1Sound.jpg'),
  require('../assets/bgSounds/2Sound.jpg'),
  require('../assets/bgSounds/3Sound.jpg'),
  require('../assets/bgSounds/4Sound.jpg'),
]

const chosen = new Map<string, number>()
let last = -1

/**
 * A picture for a track, picked at random the first time it is asked for and
 * then kept for the rest of the session — so the bar and the full page show
 * the same one. Never the same picture twice in a row. A lesson of the
 * prophets' stories has its own picture instead, and the episodes of the seerah
 * and of «الحبيب… كأنك تراه» the cover their list opens under.
 */
export function artFor(slug: string): ImageSourcePropType {
  const own = PROPHET_ART[slug]
  if (own) return own
  if (isSeerahAudioSlug(slug)) return SEERAH_ART
  if (isHabibSlug(slug)) return HABIB_ART
  let i = chosen.get(slug)
  if (i == null) {
    do { i = Math.floor(Math.random() * ARTS.length) } while (ARTS.length > 1 && i === last)
    chosen.set(slug, i)
  }
  last = i
  return ARTS[i]
}

const files = new Map<number, Promise<string | undefined>>()

/**
 * The same picture as `artFor`, as an address the media notification can open.
 *
 * In a release build a picture packed into the APK is a resource name, which
 * the notification service cannot read, so the shade fell back to a plain
 * card. expo-asset copies it out to the cache once and hands back a file://
 * path; in development it is already an http:// address from Metro.
 */
export function artUriFor(slug: string): Promise<string | undefined> {
  const mod = artFor(slug) as number
  let job = files.get(mod)
  if (!job) {
    job = (async () => {
      const direct = Image.resolveAssetSource(mod)?.uri
      if (direct && /^(file|https?):\/\//.test(direct)) return direct
      const asset = await Asset.fromModule(mod).downloadAsync()
      return asset.localUri ?? undefined
    })().catch(() => undefined)
    // A failure is not kept, so the next track tries again.
    job.then((uri) => { if (!uri) files.delete(mod) })
    files.set(mod, job)
  }
  return job
}
