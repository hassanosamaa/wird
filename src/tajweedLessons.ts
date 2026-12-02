/**
 * «اتعلم التجويد»: the rules as lessons, hung on a mind map.
 *
 * Each lesson is said in a line or two, shows the letters it turns on, and
 * then lets the reader hear it in real ayat in Al-Husary's murattal. The
 * ayat's text is bundled (`assets/tajweed-ayat.json`) and their sound is a
 * small pack of its own (`services/tajweedAudio`), so the whole course works
 * with no connection once that pack is on the device.
 *
 * An example points at the spot to listen for: the words it sits in and,
 * where the coloured mushaf marks that rule, its colour code — so only that
 * rule lights up, not every rule the ayah happens to hold. A rule the
 * coloured mushaf leaves black (الإظهار، اللام القمرية) lights the words.
 */

export interface TajweedExample {
  s: number
  a: number
  /** Word indices (from 0, Bismillah removed) the rule sits in. */
  words: number[]
  /** Only the letters of this colour code within those words, when set. */
  code?: string
  /** What to listen for, in a line. */
  note: string
}

export interface TajweedLesson {
  id: string
  title: string
  /** The coloured mushaf's code for this rule, when it colours it. */
  code?: string
  /** What it is. */
  what: string
  /** How it is read. */
  how: string
  /** The letters it turns on, when there is a set of them. */
  letters?: string[]
  /** The rhyme the letters are learnt by, when there is one. */
  rhyme?: string
  examples: TajweedExample[]
}

export interface TajweedBranch {
  id: string
  title: string
  /** One line under the branch's name on the map. */
  intro: string
  /** The code whose colour the branch wears on the map. */
  code: string
  lessons: TajweedLesson[]
}

export const TAJWEED_BRANCHES: TajweedBranch[] = [
  {
    id: 'noon',
    title: 'النون الساكنة والتنوين',
    intro: 'لما تيجي نون ساكنة (نْ) أو تنوين (ـًـٍـٌ)، الحرف اللي بعدها هو اللي بيحدد هتنطقها إزاي',
    code: 'f',
    lessons: [
      {
        id: 'izhar',
        title: 'الإظهار الحلقي',
        what: 'نون ساكنة أو تنوين بعدها حرف من حروف الحلق الستة',
        how: 'النون بتتنطق واضحة من غير غنة زيادة، وتقف عندها بلطف قبل الحرف اللي بعدها',
        letters: ['ء', 'هـ', 'ع', 'ح', 'غ', 'خ'],
        rhyme: 'أخي هاك علمًا حازه غيرُ خاسرِ',
        examples: [
          { s: 106, a: 4, words: [5, 6], note: '«مِنْ خَوْفٍ»: النون ظاهرة قبل الخاء' },
          { s: 111, a: 2, words: [2], note: '«عَنْهُ»: النون ظاهرة قبل الهاء في نفس الكلمة' },
          { s: 112, a: 4, words: [3, 4], note: '«كُفُوًا أَحَدٌ»: التنوين ظاهر قبل الهمزة' },
        ],
      },
      {
        id: 'idgham-ghunna',
        title: 'الإدغام بغنة',
        code: 'a',
        what: 'نون ساكنة أو تنوين في آخر كلمة، وأول الكلمة اللي بعدها حرف من «ينمو»',
        how: 'النون بتدخل في الحرف اللي بعدها كأنهم حرف واحد مشدّد، مع غنة من الأنف بمقدار حركتين',
        letters: ['ي', 'ن', 'م', 'و'],
        rhyme: 'يَنمو',
        examples: [
          { s: 99, a: 7, words: [0, 1], code: 'a', note: '«فَمَن يَعْمَلْ»: النون دخلت في الياء بغنة' },
          { s: 104, a: 2, words: [2, 3], code: 'a', note: '«مَالًا وَعَدَّدَهُ»: التنوين دخل في الواو بغنة' },
          { s: 105, a: 4, words: [1, 2], code: 'a', note: '«بِحِجَارَةٍ مِّن»: التنوين دخل في الميم بغنة' },
        ],
      },
      {
        id: 'idgham-no-ghunna',
        title: 'الإدغام بغير غنة',
        code: 'u',
        what: 'نون ساكنة أو تنوين وبعدها لام أو راء في الكلمة اللي بعدها',
        how: 'النون بتختفي خالص في اللام أو الراء، من غير أي غنة',
        letters: ['ل', 'ر'],
        examples: [
          { s: 112, a: 4, words: [1, 2], code: 'u', note: '«يَكُن لَّهُ»: بتتقري «يَكُلَّهُ»' },
          { s: 101, a: 7, words: [2, 3], code: 'u', note: '«عِيشَةٍ رَّاضِيَةٍ»: التنوين دخل في الراء' },
          { s: 2, a: 2, words: [7, 8], code: 'u', note: '«هُدًى لِّلْمُتَّقِينَ»: التنوين دخل في اللام' },
        ],
      },
      {
        id: 'iqlab',
        title: 'الإقلاب',
        code: 'i',
        what: 'نون ساكنة أو تنوين بعدها باء',
        how: 'النون بتتقلب ميم مخفية مع غنة، والشفايف بتقفل قفلة خفيفة. في المصحف عليها ميم صغيرة «ۢ»',
        letters: ['ب'],
        examples: [
          { s: 104, a: 4, words: [2], code: 'i', note: '«لَيُنۢبَذَنَّ»: النون اتقلبت ميم قبل الباء' },
          { s: 22, a: 61, words: [13, 14], code: 'i', note: '«سَمِيعٌۢ بَصِيرٌ»: التنوين اتقلب ميم' },
        ],
      },
      {
        id: 'ikhfa',
        title: 'الإخفاء الحقيقي',
        code: 'f',
        what: 'نون ساكنة أو تنوين بعدها حرف من الخمستاشر حرف الباقيين',
        how: 'النون مش ظاهرة ومش مدغمة: بين الاتنين، مع غنة بمقدار حركتين، واللسان بيستعد للحرف اللي بعدها',
        letters: ['ص', 'ذ', 'ث', 'ك', 'ج', 'ش', 'ق', 'س', 'د', 'ط', 'ز', 'ف', 'ت', 'ض', 'ظ'],
        rhyme: 'صِفْ ذا ثَنا كَمْ جادَ شَخْصٌ قَدْ سَما، دُمْ طَيِّبًا زِدْ في تُقًى ضَعْ ظالِما',
        examples: [
          { s: 106, a: 4, words: [2, 3], code: 'f', note: '«مِّن جُوعٍ»: النون مخفية قبل الجيم' },
          { s: 113, a: 2, words: [0, 1], code: 'f', note: '«مِن شَرِّ»: النون مخفية قبل الشين' },
          { s: 97, a: 4, words: [6, 7], code: 'f', note: '«مِّن كُلِّ»: النون مخفية قبل الكاف' },
        ],
      },
    ],
  },
  {
    id: 'meem',
    title: 'الميم الساكنة',
    intro: 'الميم الساكنة (مْ) ليها تلات أحكام، والحرف اللي بعدها هو اللي بيحدد',
    code: 'c',
    lessons: [
      {
        id: 'ikhfa-shafawi',
        title: 'الإخفاء الشفوي',
        code: 'c',
        what: 'ميم ساكنة بعدها باء',
        how: 'الميم بتتخفى مع غنة، والشفايف بتتلامس بخفة من غير ما تضغط',
        letters: ['ب'],
        examples: [
          { s: 105, a: 4, words: [0, 1], code: 'c', note: '«تَرْمِيهِم بِحِجَارَةٍ»: الميم مخفية قبل الباء' },
          { s: 100, a: 11, words: [1, 2], code: 'c', note: '«رَبَّهُم بِهِمْ»: الميم مخفية قبل الباء' },
        ],
      },
      {
        id: 'idgham-shafawi',
        title: 'الإدغام الشفوي',
        code: 'w',
        what: 'ميم ساكنة بعدها ميم',
        how: 'الميمين بيبقوا ميم واحدة مشدّدة مع غنة بمقدار حركتين',
        letters: ['م'],
        examples: [
          { s: 106, a: 4, words: [1, 2], code: 'w', note: '«أَطْعَمَهُم مِّن»: الميم دخلت في الميم' },
          { s: 104, a: 8, words: [1, 2], code: 'w', note: '«عَلَيْهِم مُّؤْصَدَةٌ»: ميم مشدّدة بغنة' },
        ],
      },
      {
        id: 'izhar-shafawi',
        title: 'الإظهار الشفوي',
        what: 'ميم ساكنة بعدها أي حرف غير الباء والميم',
        how: 'الميم بتتنطق واضحة بقفلة الشفايف، من غير غنة. خلي بالك منها أكتر قبل الفاء والواو',
        examples: [
          { s: 105, a: 1, words: [0, 1], note: '«أَلَمْ تَرَ»: الميم ظاهرة قبل التاء' },
          { s: 1, a: 7, words: [3, 4], note: '«عَلَيْهِمْ غَيْرِ»: الميم ظاهرة قبل الغين' },
          { s: 109, a: 6, words: [0, 1], note: '«لَكُمْ دِينُكُمْ»: الميم ظاهرة قبل الدال' },
        ],
      },
    ],
  },
  {
    id: 'ghunna',
    title: 'الغنة',
    intro: 'صوت حلو بيطلع من الأنف، وأوضح ما يكون في النون والميم المشدّدتين',
    code: 'g',
    lessons: [
      {
        id: 'ghunna',
        title: 'النون والميم المشدّدتين',
        code: 'g',
        what: 'أي نون أو ميم عليها شدّة (نّ، مّ)',
        how: 'غنة كاملة بمقدار حركتين، يعني قد ما تقفل صباعين وتفتحهم بهدوء',
        letters: ['نّ', 'مّ'],
        examples: [
          { s: 108, a: 1, words: [0], code: 'g', note: '«إِنَّا»: غنة على النون المشدّدة' },
          { s: 114, a: 1, words: [3], code: 'g', note: '«ٱلنَّاسِ»: غنة على النون المشدّدة' },
          { s: 104, a: 8, words: [0], code: 'g', note: '«إِنَّهَا»: غنة على النون المشدّدة' },
        ],
      },
    ],
  },
  {
    id: 'madd',
    title: 'المدود',
    intro: 'حروف المد «ا و ي» بتتمد، وطول المد بيتحدد بالحاجة اللي بعدها',
    code: 'o',
    lessons: [
      {
        id: 'madd-tabii',
        title: 'المد الطبيعي',
        code: 'n',
        what: 'حرف مد مش بعده همزة ولا سكون',
        how: 'بيتمد حركتين بس، لا أقل ولا أكتر. ده أساس كل المدود',
        letters: ['ا', 'و', 'ي'],
        examples: [
          { s: 1, a: 4, words: [0], code: 'n', note: '«مَٰلِكِ»: الألف الصغيرة بتتمد حركتين' },
          { s: 108, a: 1, words: [1], code: 'n', note: '«أَعْطَيْنَٰكَ»: مد حركتين' },
          { s: 1, a: 2, words: [3], code: 'n', note: '«ٱلْعَٰلَمِينَ»: مد طبيعي على العين' },
        ],
      },
      {
        id: 'madd-muttasil',
        title: 'المد الواجب المتصل',
        code: 'o',
        what: 'حرف مد بعده همزة في نفس الكلمة',
        how: 'بيتمد ٤ أو ٥ حركات، والحصري بيمده ٤. لازم يتمد، عشان كده اسمه «واجب»',
        examples: [
          { s: 110, a: 1, words: [1], code: 'o', note: '«جَآءَ»: المد والهمزة في كلمة واحدة' },
          { s: 106, a: 2, words: [2], code: 'o', note: '«ٱلشِّتَآءِ»: مد متصل' },
          { s: 97, a: 4, words: [1], code: 'o', note: '«ٱلْمَلَٰٓئِكَةُ»: مد متصل' },
        ],
      },
      {
        id: 'madd-munfasil',
        title: 'المد الجائز المنفصل',
        code: 'o',
        what: 'حرف مد آخر كلمة، وأول الكلمة اللي بعدها همزة',
        how: 'في رواية حفص بيتمد ٤ أو ٥ حركات زي المتصل، وفي المصحف الملوّن واخد نفس لونه',
        examples: [
          { s: 109, a: 4, words: [0, 1], code: 'o', note: '«وَلَآ أَنَا»: الألف آخر كلمة والهمزة في اللي بعدها' },
          { s: 111, a: 2, words: [0, 1], code: 'o', note: '«مَآ أَغْنَىٰ»: مد منفصل' },
          { s: 109, a: 3, words: [3, 4], code: 'o', note: '«مَآ أَعْبُدُ»: مد منفصل' },
        ],
      },
      {
        id: 'madd-lazim',
        title: 'المد اللازم',
        code: 'm',
        what: 'حرف مد بعده حرف مشدّد أو ساكن سكون أصلي',
        how: 'بيتمد ٦ حركات دايمًا، في الوصل وفي الوقف',
        examples: [
          { s: 1, a: 7, words: [8], code: 'm', note: '«ٱلضَّآلِّينَ»: مد ٦ حركات قبل اللام المشدّدة' },
          { s: 69, a: 1, words: [0], code: 'm', note: '«ٱلْحَآقَّةُ»: مد ٦ حركات قبل القاف المشدّدة' },
          { s: 2, a: 1, words: [0], code: 'm', note: '«الٓمٓ»: «لام» و«ميم» بيتمدوا ٦ حركات' },
        ],
      },
      {
        id: 'madd-arid',
        title: 'المد العارض للسكون',
        code: 'p',
        what: 'حرف مد قبل آخر حرف في الكلمة، ووقفت عليها فسكّنت آخرها',
        how: 'لما تقف بتمده ٢ أو ٤ أو ٦ حركات، ولو وصلت بيرجع مد طبيعي. وزيه مد اللين: واو أو ياء ساكنة قبلها فتحة، زي «خَوْف»',
        examples: [
          { s: 1, a: 2, words: [3], code: 'p', note: '«ٱلْعَٰلَمِينَ»: وقف على آخر الآية فالياء اتمدت' },
          { s: 1, a: 3, words: [1], code: 'p', note: '«ٱلرَّحِيمِ»: مد عارض عند الوقف' },
          { s: 106, a: 4, words: [6], code: 'p', note: '«خَوْفٍ»: مد لين عند الوقف' },
        ],
      },
    ],
  },
  {
    id: 'qalqala',
    title: 'القلقلة',
    intro: 'خمس حروف لو سكنت بتعمل صوت خفيف كأنها بتترد',
    code: 'q',
    lessons: [
      {
        id: 'qalqala',
        title: 'حروف القلقلة',
        code: 'q',
        what: 'حرف من «قطب جد» ساكن، في نص الكلمة أو في آخرها لما تقف',
        how: 'بتنطق الحرف بنبرة خفيفة كأنه بيرتد، من غير ما تحط بعده حركة. وفي آخر الآية عند الوقف بتبقى أوضح',
        letters: ['ق', 'ط', 'ب', 'ج', 'د'],
        rhyme: 'قُطْبُ جَدٍّ',
        examples: [
          { s: 112, a: 1, words: [3], code: 'q', note: '«أَحَدٌ»: قلقلة الدال عند الوقف' },
          { s: 113, a: 1, words: [3], code: 'q', note: '«ٱلْفَلَقِ»: قلقلة القاف عند الوقف' },
          { s: 96, a: 1, words: [0], code: 'q', note: '«ٱقْرَأْ»: قلقلة القاف الساكنة في نص الكلمة' },
          { s: 111, a: 1, words: [4], code: 'q', note: '«وَتَبَّ»: قلقلة الباء عند الوقف' },
        ],
      },
    ],
  },
  {
    id: 'lam',
    title: 'اللامات وهمزة الوصل',
    intro: 'حروف مكتوبة في المصحف، بعضها بيتنطق وبعضها لأ',
    code: 'l',
    lessons: [
      {
        id: 'lam-shamsiya',
        title: 'اللام الشمسية',
        code: 'l',
        what: 'لام «ال» وبعدها حرف عليه شدّة',
        how: 'اللام مبتتنطقش، وبتنتقل على طول للحرف المشدّد. اسمها شمسية عشان «الشَّمس»',
        letters: ['ط', 'ث', 'ص', 'ر', 'ت', 'ض', 'ذ', 'ن', 'د', 'س', 'ظ', 'ز', 'ش', 'ل'],
        examples: [
          { s: 114, a: 1, words: [3], code: 'l', note: '«ٱلنَّاسِ»: بتتقري «انّاس»' },
          { s: 1, a: 3, words: [0, 1], code: 'l', note: '«ٱلرَّحْمَٰنِ ٱلرَّحِيمِ»: اللام ساكتة قبل الراء' },
          { s: 106, a: 2, words: [2, 3], code: 'l', note: '«ٱلشِّتَآءِ وَٱلصَّيْفِ»: اللام ساكتة' },
        ],
      },
      {
        id: 'lam-qamariya',
        title: 'اللام القمرية',
        what: 'لام «ال» وعليها سكون، وبعدها حرف مش مشدّد',
        how: 'اللام بتتنطق واضحة. اسمها قمرية عشان «القَمَر». حروفها: «ابغِ حجّك وخف عقيمه»',
        rhyme: 'ابْغِ حَجَّكَ وَخَفْ عَقِيمَه',
        examples: [
          { s: 113, a: 1, words: [3], note: '«ٱلْفَلَقِ»: اللام ظاهرة قبل الفاء' },
          { s: 1, a: 2, words: [0], note: '«ٱلْحَمْدُ»: اللام ظاهرة قبل الحاء' },
          { s: 97, a: 1, words: [4], note: '«ٱلْقَدْرِ»: اللام ظاهرة قبل القاف' },
        ],
      },
      {
        id: 'hamzat-wasl',
        title: 'همزة الوصل',
        code: 'h',
        what: 'ألف عليها علامة صغيرة «ٱ» في أول الكلمة',
        how: 'لو بدأت بيها بتنطقها همزة، ولو وصلتها بالكلمة اللي قبلها بتسقط ومتتنطقش',
        examples: [
          { s: 96, a: 1, words: [0, 1], code: 'h', note: '«ٱقْرَأْ بِٱسْمِ»: الأولى اتنطقت عشان بدأنا بيها، والتانية سقطت' },
          { s: 2, a: 2, words: [0, 1], code: 'h', note: '«ذَٰلِكَ ٱلْكِتَٰبُ»: الهمزة سقطت في الوصل' },
          { s: 112, a: 2, words: [0, 1], code: 'h', note: '«ٱللَّهُ ٱلصَّمَدُ»' },
        ],
      },
      {
        id: 'silent',
        title: 'حروف تُكتب ولا تُنطق',
        code: 's',
        what: 'ألف عليها دايرة صغيرة «ا۟» بعد واو الجماعة وغيرها',
        how: 'مكتوبة في رسم المصحف بس، مبتتنطقش لا في الوصل ولا في الوقف',
        examples: [
          { s: 106, a: 3, words: [0], code: 's', note: '«فَلْيَعْبُدُوا۟»: الألف الأخيرة مبتتنطقش' },
          { s: 103, a: 3, words: [2, 3], code: 's', note: '«ءَامَنُوا۟ وَعَمِلُوا۟»' },
        ],
      },
    ],
  },
  {
    id: 'idgham-letters',
    title: 'إدغام الحروف المتشابهة',
    intro: 'حرفين مخرجهم واحد أو قريب، الأول ساكن، فبيدخل في التاني',
    code: 'd',
    lessons: [
      {
        id: 'mutajanisayn',
        title: 'إدغام المتجانسين',
        code: 'd',
        what: 'حرفين مخرجهم واحد وصفاتهم مختلفة، زي الدال في التاء',
        how: 'الحرف الأول الساكن بيختفي في التاني، ويتنطق التاني مشدّد',
        examples: [
          { s: 109, a: 4, words: [4], code: 'd', note: '«عَبَدتُّمْ»: الدال دخلت في التاء، «عَبَتُّمْ»' },
          { s: 2, a: 256, words: [5, 6], code: 'd', note: '«قَد تَّبَيَّنَ»: الدال دخلت في التاء' },
        ],
      },
      {
        id: 'mutaqaribayn',
        title: 'إدغام المتقاربين',
        code: 'b',
        what: 'حرفين مخرجهم قريب من بعض، زي القاف في الكاف',
        how: 'الأول بيدخل في التاني دخول كامل، فتسمع التاني بس مشدّد',
        examples: [
          { s: 77, a: 20, words: [1], code: 'b', note: '«نَخْلُقكُّم»: القاف دخلت في الكاف، «نَخْلُكُّم»' },
        ],
      },
    ],
  },
]

export const TAJWEED_LESSONS: TajweedLesson[] = TAJWEED_BRANCHES.flatMap((b) => b.lessons)

/** The key the lessons are marked under, like the seerah's chapters. */
export const TAJWEED_KEY = 'tajweed'

export function lessonById(id: string): { lesson: TajweedLesson; branch: TajweedBranch; index: number } | null {
  const index = TAJWEED_LESSONS.findIndex((l) => l.id === id)
  if (index < 0) return null
  const lesson = TAJWEED_LESSONS[index]
  const branch = TAJWEED_BRANCHES.find((b) => b.lessons.includes(lesson))!
  return { lesson, branch, index }
}

/** Every ayah the lessons play, once each — what the sound pack holds. */
export const TAJWEED_AYAT: [number, number][] = (() => {
  const seen = new Set<string>()
  const out: [number, number][] = []
  for (const l of TAJWEED_LESSONS) {
    for (const e of l.examples) {
      const k = `${e.s}:${e.a}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push([e.s, e.a])
    }
  }
  return out
})()
