import { fold } from '@/quranSearch'

/**
 * What makes the bot follow a conversation, not only answer a question: it
 * keeps the reader's name, knows what «ليه؟» and «وبعدين؟» are said about,
 * tells a riddle and waits for the answer, and listens to what is told it
 * without being asked anything.
 */
export interface Memory {
  name?: string
  /** What to say to «وبعدين؟» about the last answer. */
  then?: string
  /** A riddle waiting for its answer. */
  riddle?: Riddle
}
interface Riddle { ask: string; answer: string; key: RegExp }

export interface Said {
  say: string
  next?: string[]
  mem?: Memory
  /** Bring the next helping of the last answer too. */
  more?: true
}

const RIDDLES: Riddle[] = [
  { ask: 'إيه الشيء اللي كل ما تاخد منه يكبر؟', answer: 'الحفرة', key: /حفره/ },
  { ask: 'له أسنان وما بيعضّش، إيه هو؟', answer: 'المشط', key: /مشط/ },
  { ask: 'بيمشي من غير رجلين، وبيعيّط من غير عينين، إيه هو؟', answer: 'السحاب', key: /سحاب|سحابه|غيم|غيوم/ },
  { ask: 'أخت خالك ومش خالتك، تبقى مين؟', answer: 'أمك', key: /امي|امك|والدتي|والدتك|ماما/ },
  { ask: 'إيه الشيء اللي بتاعك، والناس بتستعمله أكتر منك؟', answer: 'اسمك', key: /اسم/ },
  { ask: 'كل ما زاد نقص، إيه هو؟', answer: 'العمر', key: /عمر/ },
]

const FACTS = [
  'النحلة لازم تزور ملايين الزهور عشان تعمل كيلو عسل واحد.',
  'الأخطبوط له تلات قلوب، ودمه أزرق.',
  'الضوء بياخد حوالي ٨ دقايق عشان يوصل من الشمس للأرض.',
  'اليوم على كوكب الزهرة أطول من سنته.',
  'العسل لو اتخزن مقفول كويس يفضل سنين طويلة من غير ما يفسد.',
  'أكتر من ثلثين سطح الأرض مية، وأغلبها مالحة.',
  'سورة التوبة مبتبدأش بالبسملة، وسورة النمل فيها بسملة تانية جواها.',
]
const WISDOM = [
  'اللي بتعمله كل يوم أهم من اللي بتعمله مرة.',
  'ما تردش وانت غضبان، ولا توعد وانت فرحان.',
  'مش كل باب اتقفل خسارة، ساعات بيوفّر عليك طريق.',
  'قارن نفسك بنفسك امبارح، مش بحد تاني النهارده.',
  'الكلمة الحلوة مبتكلفش، وبتفضل فاكرها ناس كتير.',
]

const pick = <T,>(list: T[], not?: T) => {
  const fresh = list.filter((x) => x !== not)
  return fresh[Math.floor(Math.random() * fresh.length)]
}

const WHY = /^(طب |طيب |و)?(ليه|ليه كده|ليه يعني|ازاي يعني|ازاي|ازاي ده|يعني ايه|يعني ايه ده)$/
const UNCLEAR = /^(انا )?(مش فاهم|مش فاهمه|مفهمتش|مافهمتش|وضح|وضحلي|وضح اكتر|اشرح|اشرح اكتر|اشرحلي|اشرحلي اكتر|فهمني|بسطها|بسطهالي|قول تاني|عيد|عيد تاني|يعني اعمل ايه|مثال|اديني مثال)$/
const THEN = /^(طب |طيب |و)?(بعدين|وبعدين|بعد كده|وبعد كده|بعدها|وبعدها|كمل|كملي|والحل|الحل ايه|اعمل ايه|اعمل ايه دلوقتي|ابدا منين|ابدا ازاي)$/
const NO_USE = /(مش|ما) ?(بينفع|بتنفع|هينفع|نفع|نفعش|قادر اعمل|هقدر)( معايا| اعمل كده| اعمل ده)?$|^(جربت|عملت) (كده|ده|كل ده|الكلام ده)( .*)?$/
const NAME = /^(?:انا )?اسمي ([^ ]+)(?: [^ ]+)?$/
const RIDDLE = /^(قولي |قول |هات |عايز |عندك |اديني )?(لغز|الغاز|فزوره|فوازير|حزر فزر|حزوره)( تاني| تانيه| كمان| غيره)?$/
const GIVE_UP = /^(مش عارف|مش عارفه|معرفش|استسلمت|الحل|الاجابه|قولي الحل|ايه الحل|الحل ايه|قول الحل|ايه الاجابه|ايه هو|ايه هي)$/

/** A reply that belongs to the conversation so far; null when what is said stands on its own. */
export function followUp(question: string, mem: Memory, answered: boolean, hasMore: boolean): Said | null {
  const text = fold(question)

  if (mem.riddle && !RIDDLE.test(text)) {
    if (GIVE_UP.test(text)) return { say: `الحل: ${mem.riddle.answer}. ناخد واحد تاني؟`, next: ['لغز تاني'] }
    if (mem.riddle.key.test(text)) return { say: `صح، ${mem.riddle.answer}! برافو عليك. واحد كمان؟`, next: ['لغز تاني'] }
    // A word or two is a guess; more than that has moved on.
    if (text.split(' ').length <= 2 && !TELLS.test(text) && !/^(شكرا|خلاص|لا|كفايه|باي|سلام)/.test(text)) return { say: 'لأ، مش هي. جرّب تاني، أو أقولك الحل.', next: ['الحل إيه؟'], mem: { riddle: mem.riddle } }
  }
  if (RIDDLE.test(text)) {
    const riddle = pick(RIDDLES, RIDDLES.find((r) => r.ask === mem.riddle?.ask))
    return { say: riddle.ask, next: ['الحل إيه؟'], mem: { riddle } }
  }
  if (/^(قولي|قول|هات|عايز|اديني)?( )?(معلومه|معلومات|معلومه (جديده|عامه|غريبه|مفيده))( تانيه| كمان)?$/.test(text)) return { say: pick(FACTS), next: ['معلومة تانية'] }
  if (/^(قولي|قول|هات|عايز|اديني)?( )?(حكمه|نصيحه|مقوله|كلمه حلوه|حاجه تحمسني)( تانيه| كمان)?$|^(حمسني|شجعني)$/.test(text)) return { say: pick(WISDOM), next: ['حكمة تانية'] }

  // «ايه» is no name: that is a question about it.
  if (/^(انا )?(اسمي ايه|فاكر اسمي|تعرف اسمي|عارف اسمي)$/.test(text)) return { say: mem.name ? `اسمك ${mem.name}. مش هنساه طول ما إحنا بنتكلم.` : 'لسه ما قلتليش. اسمك إيه؟' }
  if (NAME.test(text) && !/اسمي ايه/.test(text)) {
    const words = question.trim().split(/\s+/)
    const name = words[words.findIndex((w) => fold(w) === 'اسمي') + 1]?.replace(/[^\p{L}\p{M}]/gu, '')
    if (name) return { say: `أهلًا يا ${name}، اتشرفت بيك. احكيلي، في بالك إيه؟`, mem: { name } }
  }

  if (!answered) return null
  if (NO_USE.test(text)) return { say: 'تمام، مش كل حل ينفع مع كل الناس. إيه أكتر حاجة وقفتك فيه؟ قولي وندوّر على طريقة أسهل.', more: hasMore || undefined }
  if (THEN.test(text) && mem.then) return { say: mem.then, more: hasMore || undefined }
  if (THEN.test(text) || UNCLEAR.test(text) || WHY.test(text)) {
    if (mem.then) return { say: mem.then, more: hasMore || undefined }
    if (hasMore) return { say: 'خليني أقولهالك بكلام ربنا، يمكن تطمّن قلبك أكتر:', more: true }
    return { say: 'قولي أنهي حتة بالظبط، أو احكيلي موقفك بالتفصيل، وأنا أمشي معاك خطوة خطوة.' }
  }
  return null
}

/** Words that ask for something: what holds one is a question, not a story. */
const ASKS = /(^| )(ايه|اي|ليه|ازاي|ازي|كيف|فين|اين|مين|من هو|امتي|متي|كام|كم|هل|ممكن|عايز|عايزه|عاوز|عاوزه|قولي|هات|يعني|اشرح|ما هو|ما هي|ماذا|لماذا|حديث|ايه عن|دعا|سوره|قصه|تفسير|حكم)( |$)/
const TELLS = /^(و|ف)?(بعدها |بعدين |بعد كده )?(انا|احنا|النهارده|انهارده|امبارح|اول امبارح|بكره|حاسس|حاسه|كنت|كان عندي|عندي|لسه|روحت|رحت|جيت|شفت|اكلت|شربت|خلصت|اشتريت|قابلت|اتكلمت|سافرت|رجعت|صحيت|نمت|لعبت|ذاكرت|اشتغلت|عملت|نسيت|ضيعت|اتاخرت|اتخانقت|صاحبي|صاحبتي|اخويا|اختي|امي|ابويا|ابني|بنتي|مراتي|جوزي|مديري|الدنيا|الناس|محدش|بحب|بكره|نفسي|مبقتش|مش قادر|مش طايق|مش عارف|مش عارفه)( |$)/
const GLAD = /(خلصت|نجحت|كسبت|لقيت|اشتريت|قبلوني|اتقبلت|فرحت|مبسوط|حلو|جميل|احسن|اتخطبت|اتجوزت|ذاكرت|حفظت|صليت)/

const HEARD = [
  'سامعك. وحسيت بإيه ساعتها؟',
  'فاهمك. احكيلي أكتر، حصل إيه بعدها؟',
  'طيب، وإيه أكتر حاجة شاغلة بالك في الموضوع ده؟',
]
const HEARD_GLAD = ['حلو أوي! احكيلي أكتر، حصلت إزاي؟', 'الله، ربنا يزيدك. وناوي على إيه بعدها؟']

/** Whether the reader is telling something rather than asking it. */
export const isTelling = (question: string) => {
  const text = fold(question)
  return !/[?؟]/.test(question) && !ASKS.test(text) && TELLS.test(text) && text.split(' ').length > 1
}

/** Subjects a day is full of: named in passing, they are no trouble until something wrong is said of them. */
const PLAIN = ['provision', 'people', 'parents']
const TROUBLE = /(^| )(مش|مفيش|مافيش|ماليش|مليش|محتاج|محتاجه|محدش|وحش|صعب|مبقتش|عليا|فقير|ديون|مديون|مات|ماتت|بعيد)( |$)|تعب|ضايق|خانق|خناق|زعل|خصام|خاصم|قاطع|ظلم|مشكل|مشاكل|رفد|طرد|زعق|كره|خسر|عيط|خايف|قلق|وجع|كسر|مكسور|ضاع|ضيع|يايس|اياس|يأس|زهق|قرف|مخنوق|وحيد|لوحدي|وحشني|وحشتني|خذل|ندم|ذنب|مرهق|منهار|انهار|حيران|تايه|فشل|احباط|محبط/
/** Whether something is weighing on whoever wrote it. */
export const isTroubled = (question: string) => TROUBLE.test(fold(question))
/** Asked for comfort itself, or saying in one of its many ways that all is not well. */
export const WANTS_COMFORT = /(^| )(طمني|طمنيني|طمن|يطمني|تطمني|يطمن|اطمن|واسيني|يواسيني|صبرني|هديني|يهديني|يطبطب|طبطب|يريحني|ريحني|ريح)( |$)|(قلبي|صدري|روحي) (مقبوض|مقبوضه|تعبان|تعبانه|تقيل|ضيق|مش مرتاح)|يايس|(فقدت|مفيش|معنديش) (ال)?امل|(مضغوط|مضغوطه|منهار|منهاره|محبط|محبطه)( |$)|(حاسس|حاسه) ب(ال)?(فراغ|ضياع|ضغط|احباط|يأس|ياس)|(نفسي|عايز|عايزه|محتاج) (ارتاح|راحه)|(الدنيا|حياتي) .*(سودا|بتقع|بتنهار|اتقفلت|مقفوله)|(كل حاجه|حاجه).*(بتقع|بتنهار|ضدي)/
export const inPassing = (question: string, subject: string) => isTelling(question) && PLAIN.includes(subject) && !TROUBLE.test(fold(question))

/** What a listener says, when nothing was asked. */
export function listen(question: string, last?: string): string {
  const text = fold(question)
  return pick(GLAD.test(text) && !/(^| )(مش|ما|مبقتش|محدش)( |$)/.test(text) ? HEARD_GLAD : HEARD, last)
}

/** «إيه رأيك في …»: it has none, and says so before being useful. */
export const OPINION = /(ايه|اي) (رايك|رايك في)|^رايك/
