import type { ImageSourcePropType } from 'react-native'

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
 * the same one. Never the same picture twice in a row.
 */
export function artFor(slug: string): ImageSourcePropType {
  let i = chosen.get(slug)
  if (i == null) {
    do { i = Math.floor(Math.random() * ARTS.length) } while (ARTS.length > 1 && i === last)
    chosen.set(slug, i)
  }
  last = i
  return ARTS[i]
}
