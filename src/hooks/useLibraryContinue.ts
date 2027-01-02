import { useMemo } from 'react'
import type { ImageSourcePropType } from 'react-native'
import {
  BOOKS_ART, HADITH_ART, LIBRARY_COVER, NAMES_ART, PROPHETS_ART, SAHABA_ART, SEERAH_READ_ART, SEERAH_VIDEOS_ART, SUNAN_ART,
} from '@/libraryArt'
import { isNawawiSlug } from '@/nawawiAudio'
import { SCIENCES_ART } from '@/sciences'
import { seerahVideoList, useSeerahVideos } from '@/seerahVideos'
import { artFor } from '@/soundArt'
import { isLibraryAudio, useLastListen, type LastListen } from '@/store/lastListen'
import { useLastReading } from '@/store/lastReading'
import { useVideoPlaces } from '@/store/videoPlace'

/** Something in the library left midway: read, heard or watched. */
export type LibraryPlace = { key: string; art: ImageSourcePropType; title: string; at: number } & (
  | { kind: 'read'; section: string; route: string }
  | { kind: 'listen'; listen: LastListen }
  | { kind: 'watch'; position: number; duration: number; route: string }
)

/** More than this and the row is a list, not what was in hand. */
const MOST = 6

/** A page's picture, by where it is in the library. */
const ART: [start: string, art: ImageSourcePropType][] = [
  ['/seerah', SEERAH_READ_ART],
  ['/prophets', PROPHETS_ART],
  ['/sahaba', SAHABA_ART],
  ['/sunan', SUNAN_ART],
  ['/names', NAMES_ART],
  ['/hadith', HADITH_ART],
  ['/sciences', SCIENCES_ART],
  ['/books', BOOKS_ART],
  ['/mybook', BOOKS_ART],
  ['/riyad', BOOKS_ART],
]
const artOf = (route: string) => ART.find(([start]) => route.startsWith(start))?.[1] ?? LIBRARY_COVER

/** What to pick back up in the library, the latest first: the last page of each section, the last episode of each series, and the video left midway. */
export function useLibraryContinue(): LibraryPlace[] {
  const lastRead = useLastReading((s) => s.entry)
  const recent = useLastReading((s) => s.recent)
  const lastHeard = useLastListen((s) => s.entry)
  const heard = useLastListen((s) => s.library)
  const places = useVideoPlaces((s) => s.places)
  const listed = useSeerahVideos()

  return useMemo(() => {
    const out: LibraryPlace[] = []

    // `entry` alone is what was kept before each section had its own.
    for (const r of recent.length ? recent : lastRead ? [lastRead] : []) {
      out.push({ key: `read:${r.kicker}`, kind: 'read', art: artOf(r.route), title: r.title, section: r.kicker, route: r.route, at: r.at })
    }

    const listens = { ...heard }
    if (lastHeard && isLibraryAudio(lastHeard.item)) listens[lastHeard.item.parentId] = lastHeard
    for (const [series, l] of Object.entries(listens)) {
      out.push({
        key: `listen:${series}`, kind: 'listen', listen: l, title: l.item.title, at: l.savedAt,
        art: isNawawiSlug(l.item.slug) ? HADITH_ART : artFor(l.item.slug),
      })
    }

    const video = seerahVideoList(listed)
      .flatMap((v) => {
        const place = places[listed.videos[v.key]]
        return place ? [{ v, place }] : []
      })
      .sort((a, b) => b.place.at - a.place.at)[0]
    if (video) {
      out.push({
        key: 'watch', kind: 'watch', art: SEERAH_VIDEOS_ART, title: video.v.title, at: video.place.at,
        position: video.place.position, duration: video.place.duration, route: `/seerah/video?id=${Number(video.v.key) - 1}`,
      })
    }

    return out.sort((a, b) => b.at - a.at).slice(0, MOST)
  }, [lastRead, recent, lastHeard, heard, places, listed])
}
