import { buildSurahUrl, SURAH_NAMES, type ApiMoshaf, type ApiReciter } from '@/api'
import type { AudioItem } from '@/data'

/**
 * One surah in one reciter's voice, as the player wants it.
 *
 * The catalogue serves a file per surah, so this is the smallest thing that
 * can be played or saved. Its `slug` is what the downloads are keyed by, and
 * it names the recording as well as the reciter: the same sheikh published
 * murattal and mujawwad are different files of different lengths, and saving
 * one is not saving the other.
 *
 * Shared between the reader and the listening sheet so that the thing offered
 * for download and the thing that later plays are the same item, down to the
 * slug — anything else and the reader would quietly stream a file it had
 * already saved.
 */
export function surahAudioItem(
  reciter: ApiReciter,
  moshaf: ApiMoshaf,
  surahId: number
): AudioItem {
  return {
    slug: `r${reciter.id}-m${moshaf.id}-s${surahId}`,
    title: SURAH_NAMES[surahId] ?? `سورة ${surahId}`,
    sheikh: reciter.name ?? '',
    category: 'quran',
    parentId: String(reciter.id ?? ''),
    order: surahId,
    duration: '--:--',
    size: '~',
    description: '',
    published: true,
    version: 1,
    url: buildSurahUrl(String(moshaf.server ?? ''), surahId, moshaf.ext),
  }
}
