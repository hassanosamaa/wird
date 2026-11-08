// ─────────────────────────────────────────────────────────────────────────────
// Tajweed — colouring the rules of recitation on the page
// ─────────────────────────────────────────────────────────────────────────────
//
// The `quran-tajweed` edition on alquran.cloud ships the text already marked
// up, in a small bracket notation rather than HTML:
//
//     بِسْمِ [h:1[ٱ]للَّهِ [h:2[ٱ][l[ل]رَّحْمَ[n[ـٰ]نِ
//            └──┬──┘ └┬┘
//               │     └── the letters the rule applies to
//               └──────── rule code, with a running counter after the colon
//
// Seventeen codes appear across the whole Quran. The counter is only an id for
// the occurrence and carries no meaning, so it is parsed and dropped.

/** The seventeen rule codes used by the edition. */
export type TajweedRule =
  | 'g' | 'q'                      // ghunnah, qalqalah
  | 'f' | 'a' | 'u' | 'i'          // noon sakinah and tanween
  | 'c' | 'w'                      // meem sakinah
  | 'n' | 'p' | 'o' | 'm'          // the madds, shortest to longest
  | 'd' | 'b'                      // idgham of close and alike letters
  | 'h' | 'l' | 's'                // written but not pronounced as written

export interface TajweedStyle {
  /** What the rule is called, as a reciter would name it. */
  name: string
  /** One line on what the mouth actually does. */
  hint: string
  /** Ink on a light page. */
  light: string
  /** Ink on a dark page, lifted so it still carries at reading size. */
  dark: string
}

/**
 * The palette follows the convention of printed tajweed mushafs — green for
 * assimilation, red for the bounced letters, blues deepening with the length
 * of a madd, grey for letters that are written but not sounded.
 *
 * Every colour is given twice. The dark values are not the light ones lightened
 * by rule: a hue that reads as distinct on paper can collapse into its
 * neighbour on a dark page, so the dark set is spaced out on its own.
 */
export const TAJWEED_STYLES: Record<TajweedRule, TajweedStyle> = {
  // ── Ghunnah and qalqalah ────────────────────────────────────────────────
  g: {
    name: 'غُنَّة',
    hint: 'نون أو ميم مشددة — أمسك الغنة حركتين',
    light: '#C2710C',
    dark: '#FFB454',
  },
  q: {
    name: 'قَلْقَلَة',
    hint: 'اضغط الحرف الساكن فيرتدّ الصوت — ق ط ب ج د',
    light: '#C62828',
    dark: '#FF8A80',
  },

  // ── Noon sakinah and tanween ────────────────────────────────────────────
  f: {
    name: 'إخفاء',
    hint: 'أخفِ النون بين الإظهار والإدغام مع غنة',
    light: '#8B2DA8',
    dark: '#DA9BF2',
  },
  a: {
    name: 'إدغام بغنة',
    hint: 'أدغم النون في ي ن م و مع غنة',
    light: '#1B7A3E',
    dark: '#62D98C',
  },
  u: {
    name: 'إدغام بغير غنة',
    hint: 'أدغم النون في ل أو ر بلا غنة',
    light: '#5B7A1F',
    dark: '#B6D96B',
  },
  i: {
    name: 'إقلاب',
    hint: 'اقلب النون ميمًا مخفاة عند الباء',
    light: '#0E7490',
    dark: '#52D2F0',
  },

  // ── Meem sakinah ────────────────────────────────────────────────────────
  c: {
    name: 'إخفاء شفوي',
    hint: 'ميم ساكنة قبل باء — أخفِها بالشفتين مع غنة',
    light: '#A62A8C',
    dark: '#F08FD8',
  },
  w: {
    name: 'إدغام شفوي',
    hint: 'ميم ساكنة قبل ميم — أدغمها مع غنة',
    light: '#2E7D32',
    dark: '#86DC92',
  },

  // ── The madds, shortest to longest ──────────────────────────────────────
  n: {
    name: 'مد طبيعي',
    hint: 'حركتان، لا أكثر ولا أقل',
    light: '#6B8FC7',
    dark: '#AFC9EC',
  },
  p: {
    name: 'مد جائز منفصل',
    hint: 'حركتان أو أربع أو ست — على اختيار القارئ',
    light: '#3F6FD8',
    dark: '#93BAFF',
  },
  o: {
    name: 'مد واجب متصل',
    hint: 'الهمزة بعد المد في كلمة واحدة — أربع أو خمس حركات',
    light: '#2439B8',
    dark: '#7D96FF',
  },
  m: {
    name: 'مد لازم',
    hint: 'ست حركات، لازمة لا تنقص',
    light: '#151C84',
    dark: '#8C9EFF',
  },

  // ── Idgham of close and alike letters ───────────────────────────────────
  d: {
    name: 'إدغام متجانسين',
    hint: 'حرفان من مخرج واحد — أدغم الأول في الثاني',
    light: '#4B6A86',
    dark: '#9FBDD4',
  },
  b: {
    name: 'إدغام متقاربين',
    hint: 'حرفان تقارب مخرجاهما — أدغم الأول في الثاني',
    light: '#4B6A86',
    dark: '#9FBDD4',
  },

  // ── Written, but not sounded as written ─────────────────────────────────
  h: {
    name: 'همزة وصل',
    hint: 'تُنطق في الابتداء وتسقط في الوصل',
    light: '#9AA0A6',
    dark: '#8A9199',
  },
  l: {
    name: 'لام شمسية',
    hint: 'لام لا تُنطق — تُدغم في الحرف بعدها',
    light: '#9AA0A6',
    dark: '#8A9199',
  },
  s: {
    name: 'حرف لا يُنطق',
    hint: 'مكتوب في الرسم ولا صوت له',
    light: '#9AA0A6',
    dark: '#8A9199',
  },
}

/** The legend, grouped the way the rules are taught. */
export const TAJWEED_GROUPS: Array<{ title: string; rules: TajweedRule[] }> = [
  { title: 'أحكام النون الساكنة والتنوين', rules: ['f', 'a', 'u', 'i'] },
  { title: 'أحكام الميم الساكنة', rules: ['c', 'w'] },
  { title: 'المدود', rules: ['n', 'p', 'o', 'm'] },
  { title: 'الغنة والقلقلة', rules: ['g', 'q'] },
  { title: 'الإدغام', rules: ['d', 'b'] },
  { title: 'حروف لا تُنطق كما تُكتب', rules: ['h', 'l', 's'] },
]

export interface TajweedSegment {
  text: string
  /** null for the plain run between two marked stretches. */
  rule: TajweedRule | null
}

/**
 * Opens a marked stretch: `[rule[` or `[rule:1234[`. Sticky, so it is tested
 * at the cursor rather than searched for.
 */
const OPEN = /\[([a-z]+)(?::\d+)?\[/y

/**
 * A bracketed run carrying no rule code, as in `ٱفْتَرَ[ٮٰ]هُ` at 32:3 — the
 * edition's way of noting an alternate rasm glyph. One verse in the Quran has
 * one. The brackets are notation, so they are dropped and the letters kept.
 */
const BARE = /\[([^[\]]*)\]/y

/**
 * Splits marked-up ayah text into coloured and plain runs.
 *
 * The markers nest — a silent alif sits inside a madd in thirty-four verses,
 * `[o[ُوٓ[s[اْ]‌ۚ]` — so this walks the string with a stack rather than
 * matching pairs. The innermost rule wins, that being the more specific of the
 * two: in that example the alif is grey because it is not sounded, while the
 * waw before it keeps the blue of the madd.
 *
 * Anything malformed is kept as text rather than dropped: an unknown code, or
 * a bracket that closes nothing, leaves the verse uncoloured at that point but
 * never short a letter.
 */
export function parseTajweed(text: string): TajweedSegment[] {
  const out: TajweedSegment[] = []
  const open: (TajweedRule | null)[] = []
  let buf = ''

  const flush = () => {
    if (!buf) return
    const rule = open.length ? open[open.length - 1] : null
    const prev = out[out.length - 1]
    // Adjacent runs under the same rule are one run, which keeps the page from
    // being built out of several thousand text nodes.
    if (prev && prev.rule === rule) prev.text += buf
    else out.push({ text: buf, rule })
    buf = ''
  }

  for (let i = 0; i < text.length;) {
    if (text[i] === '[') {
      OPEN.lastIndex = i
      const m = OPEN.exec(text)
      if (m) {
        flush()
        const code = m[1] as TajweedRule
        open.push(code in TAJWEED_STYLES ? code : null)
        i = OPEN.lastIndex
        continue
      }
      BARE.lastIndex = i
      const bare = BARE.exec(text)
      if (bare) {
        buf += bare[1]
        i = BARE.lastIndex
        continue
      }
    }
    if (text[i] === ']' && open.length) {
      flush()
      open.pop()
      i++
      continue
    }
    buf += text[i]
    i++
  }

  flush()
  return out
}

/**
 * Brings the tajweed edition's spelling back to the one the page already sets.
 *
 * The two editions write the same words with different marks, and the reader
 * flicks between them: turning colour on must not reshape the text underneath
 * it. The substitutions below are the ones that actually occur, counted across
 * all 6,236 verses:
 *
 *   U+0672 → U+0670   1561×  a full alef carrying a wavy hamza, where the page
 *                            sets a dagger alef — this is the mark that showed
 *                            up as a circle after the dal of ذَٰلِكَ
 *   U+0640 → (gone)   5065×  tatweel, a stretch of the baseline under a mark
 *   U+200C → space    3561×  a zero-width joiner standing in for a space
 *   U+066E → U+0649    161×  dotless beh, written elsewhere as alef maqsura
 *
 * And, on a letter the `s` rule marks as unsounded, the sukun: the Uthmani
 * edition marks those with a small high rounded zero, which the page drops
 * because the mushaf face draws it at full size. A sukun left in its place
 * would put the same circle back.
 *
 * What is left over after this is spelling the two editions genuinely disagree
 * on — ٱلْأَخِرِ against ٱلْءَاخِرِ and the like — and the iqlab meems, which
 * the tajweed edition states in colour rather than in ink.
 */
export function normaliseRasm(text: string, rule: TajweedRule | null): string {
  const out = text
    .replace(/\u0640/g, '')
    .replace(/\u200C/g, ' ')
    .replace(/\u0672/g, '\u0670')
    .replace(/\u066E/g, '\u0649')

  return rule === 's' ? out.replace(/\u0652/g, '') : out
}

/** The verse with every marker removed — what the text would read as plain. */
export function stripTajweed(text: string): string {
  return parseTajweed(text).map((s) => s.text).join('')
}
