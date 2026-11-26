import reflectData from '@/data/reflect.json'

/**
 * التأمل حسب الحال — a mood, and the verses that answer it.
 *
 * Two decisions hold this feature up, and both are deliberate:
 *
 *  1. **The table is written, not generated.** Nothing here asks a language
 *     model which ayah suits a feeling. A verse handed to someone who just
 *     said "أنا مذنب" can read as a verdict on them, and a verse lifted out of
 *     its context can mean the opposite of what the reader takes from it. So
 *     the pairing is a fixed table, small enough for a person to read in full
 *     and check — and it works on a dead connection, which a model would not.
 *
 *  2. **The app writes no commentary.** The result screen shows the ayah, its
 *     place in the mushaf, and a way into the surah — where the app's own
 *     tafsir already lives, per ayah, from published mufassirin. It does not
 *     explain the verse in its own words, because that is not ours to write.
 *
 * The verse texts come from `scripts/build-reflect.mjs`, which pulls each one
 * from the same quran-uthmani edition the mushaf screen reads. None of it is
 * typed by hand.
 *
 * The repetition counts are a suggestion for how long to sit with the words,
 * not a ruling — except the three marked `fixed`, whose counts the adhkar
 * chapter itself states.
 */

export interface VerseRef {
  surah: number
  ayah: number
}

export interface MoodDhikr {
  text: string
  count: number
  /** True where the adhkar literature fixes this count, not us. */
  fixed?: boolean
}

export interface Mood {
  id: string
  /** The word on the chip. One word, because a list of sentences is not a choice. */
  label: string
  /** What the reader is told they picked, in the result's header. */
  forWhom: string
  verses: VerseRef[]
  dhikr: MoodDhikr
}

export const MOODS: Mood[] = [
  {
    id: 'grief',
    label: 'مهموم',
    forWhom: 'لمن أثقله الهمّ',
    verses: [
      { surah: 94, ayah: 5 },
      { surah: 94, ayah: 6 },
      { surah: 12, ayah: 86 },
    ],
    dhikr: { text: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', count: 7 },
  },
  {
    id: 'anxious',
    label: 'قلِق',
    forWhom: 'لمن ضاق صدره بما لم يأتِ بعد',
    verses: [
      // 65:3 and not 65:2. The famous clause "ومن يتق الله يجعل له مخرجا"
      // closes 65:2, but that verse is a ruling on divorce from beginning to
      // end — showing it whole to someone who said they are anxious answers a
      // question they did not ask. 65:3 is about reliance and provision
      // throughout, which is the thing itself.
      { surah: 65, ayah: 3 },
      { surah: 2, ayah: 286 },
    ],
    // Hisn al-Muslim fixes this one at seven, morning and evening.
    dhikr: {
      text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ',
      count: 7,
      fixed: true,
    },
  },
  {
    id: 'afraid',
    label: 'خائف',
    forWhom: 'لمن خاف',
    verses: [
      { surah: 3, ayah: 173 },
      { surah: 9, ayah: 40 },
    ],
    // Three times, as the chapter states.
    dhikr: {
      text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
      count: 3,
      fixed: true,
    },
  },
  {
    id: 'repentant',
    label: 'مذنب',
    forWhom: 'لمن ندِم',
    verses: [
      { surah: 39, ayah: 53 },
      // 25:70 and not 2:222. "إن الله يحب التوابين" is the closing clause of a
      // verse whose subject is menstruation; the whole of 25:70 is repentance
      // and what follows it.
      { surah: 25, ayah: 70 },
    ],
    // A hundred a day, as the chapter states.
    dhikr: { text: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', count: 100, fixed: true },
  },
  {
    id: 'lonely',
    label: 'وحيد',
    forWhom: 'لمن وجد نفسه وحده',
    verses: [
      { surah: 50, ayah: 16 },
      { surah: 2, ayah: 186 },
    ],
    dhikr: { text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ', count: 3 },
  },
  {
    id: 'weary',
    label: 'متعب',
    forWhom: 'لمن أتعبه يومه',
    verses: [
      { surah: 13, ayah: 28 },
      { surah: 2, ayah: 153 },
    ],
    dhikr: { text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', count: 10 },
  },
  {
    id: 'grateful',
    label: 'شاكر',
    forWhom: 'لمن أراد أن يشكر',
    verses: [
      { surah: 14, ayah: 7 },
      { surah: 16, ayah: 18 },
    ],
    dhikr: { text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', count: 33 },
  },
  {
    id: 'joyful',
    label: 'فرِح',
    forWhom: 'لمن فرِح',
    verses: [
      { surah: 10, ayah: 58 },
      { surah: 7, ayah: 43 },
    ],
    dhikr: { text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', count: 100 },
  },
]

interface BundledVerse {
  surah: number
  ayah: number
  text: string
  surahName: string
}

interface BundledReflect {
  edition: string
  source: string
  built: string
  verses: Record<string, BundledVerse>
}

const BUNDLE = reflectData as BundledReflect

/** The text of one verse, or null when the bundle has not been built for it. */
export function verseText(ref: VerseRef): BundledVerse | null {
  return BUNDLE.verses[`${ref.surah}:${ref.ayah}`] ?? null
}

export function moodById(id: string): Mood | null {
  return MOODS.find((m) => m.id === id) ?? null
}

/**
 * The verses of a mood that the bundle actually has.
 *
 * A reference with no bundled text is dropped rather than shown empty: a blank
 * where an ayah should be is worse than one fewer ayah.
 */
export function versesOf(mood: Mood): BundledVerse[] {
  return mood.verses.map(verseText).filter((v): v is BundledVerse => v !== null)
}

/**
 * A verse for today, the same one all day for everybody.
 *
 * Picked from the whole table by the date, so آية اليوم needs no network, no
 * server and no stored state — and two readers comparing phones see the same
 * verse, which is the point of calling it the day's.
 */
export function verseOfDay(date = new Date()): BundledVerse | null {
  const all = Object.values(BUNDLE.verses)
  if (all.length === 0) return null
  // Days since the epoch in local time, so it turns over at the reader's
  // midnight rather than at UTC's.
  const days = Math.floor(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86_400_000
  )
  // Sorted, so the order does not depend on how the JSON happens to be keyed.
  const sorted = [...all].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah)
  return sorted[((days % sorted.length) + sorted.length) % sorted.length]
}
