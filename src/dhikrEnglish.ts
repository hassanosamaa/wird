/**
 * The common adhkar in English: how each is said, and what it means — shown
 * under the Arabic on the tasbih, as on the picture the reader chose.
 * Matched on the bare letters, so a dhikr typed with or without its vowel
 * marks still finds its line. A dhikr not listed simply shows none.
 */
const LINES: { ar: string; say: string; means: string }[] = [
  { ar: 'سبحان الله', say: 'SubhanAllah', means: 'Glory be to Allah' },
  { ar: 'الحمد لله', say: 'Alhamdulillah', means: 'All praise is due to Allah' },
  { ar: 'الله اكبر', say: 'Allahu Akbar', means: 'Allah is the Greatest' },
  { ar: 'استغفر الله', say: 'Astaghfirullah', means: 'I seek forgiveness from Allah' },
  { ar: 'لا اله الا الله', say: 'La ilaha illallah', means: 'There is no god but Allah' },
  { ar: 'اللهم صل علي محمد', say: 'Allahumma salli ala Muhammad', means: 'O Allah, send blessings upon Muhammad' },
  { ar: 'لا حول ولا قوه الا بالله', say: 'La hawla wa la quwwata illa billah', means: 'There is no power nor strength except with Allah' },
  { ar: 'سبحان الله وبحمده', say: 'SubhanAllahi wa bihamdihi', means: 'Glory be to Allah and praise Him' },
  { ar: 'سبحان الله العظيم', say: 'SubhanAllahil Azeem', means: 'Glory be to Allah, the Most Great' },
  { ar: 'استغفر الله واتوب اليه', say: 'Astaghfirullaha wa atubu ilayh', means: 'I seek Allah’s forgiveness and turn to Him' },
]

/** Bare letters: no vowel marks, one form of alef, ya and ta marbuta. */
function bare(s: string): string {
  return s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const BY_BARE = new Map(LINES.map((l) => [bare(l.ar), l]))

export function dhikrEnglish(text?: string): { say: string; means: string } | null {
  if (!text) return null
  return BY_BARE.get(bare(text)) ?? null
}
