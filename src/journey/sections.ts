import type { IconName } from '@/components/Icons'
import { toArabicNum } from '@/memorizeMap'
import { dayKey } from '@/store/sunan'
import type { JourneyState } from '@/store/journey'
import { IMPACT } from '@/journey/data/impact'
import { MIRROR } from '@/journey/data/mirror'
import { MISTAKES } from '@/journey/data/mistakes'
import { MOMENT_STATES } from '@/journey/data/moments'
import { SCENES } from '@/journey/data/whatif'
import { TOPICS } from '@/journey/data/explore'
import type { Href } from '@/journey/types'

/** The journeys of «رحلتي إلى الله», as their page lists them. */
export interface JourneySection {
  id: string
  title: string
  hint: string
  icon: IconName
  href: Href
  /** Where the reader is in it; none for the ones that keep no count on purpose. */
  progress?: (s: JourneyState) => string | null
}

const of = (n: number, all: number) => (n ? `${toArabicNum(n)} من ${toArabicNum(all)}` : null)
const momentsAll = MOMENT_STATES.reduce((n, x) => n + x.moments.length, 0)
const tasksAll = IMPACT.reduce((n, d) => n + d.tasks.length, 0)

/** What a day's journey says once it is finished. */
export const DONE = 'تم'
const mirrorToday = (s: JourneyState) => {
  const n = s.mirror.day === dayKey() ? Object.keys(s.mirror.answers).length : 0
  return n >= MIRROR.length ? DONE : of(n, MIRROR.length)
}

export const JOURNEY_TITLE = 'رحلتي إلى الله'

/** What is done afresh every day. */
export const JOURNEY_TODAY: JourneySection[] = [
  { id: 'minute', title: 'تحدي الدقيقة الواحدة', hint: 'حاجة واحدة نافعة في دقيقة', icon: 'timer', href: '/journey/minute', progress: (s) => (s.minuteDays.includes(dayKey()) ? DONE : null) },
  { id: 'mirror', title: 'مرآة النفس', hint: 'أسئلة آخر اليوم، بينك وبين نفسك', icon: 'eyeOff', href: '/journey/mirror', progress: (s) => mirrorToday(s) },
  { id: 'vanish', title: 'افعل الخير واختفِ', hint: 'عمل واحد في السر كل يوم', icon: 'moon', href: '/journey/vanish' },
]

export const JOURNEY_GROUPS: { title: string; items: JourneySection[] }[] = [
  {
    title: 'مع القرآن',
    items: [
      { id: 'ayah', title: 'عِش مع آية', hint: 'كلمة كلمة، لحد ما تعمل بيها', icon: 'mushaf', href: '/journey/ayah', progress: (s) => (s.tadabbur.length ? toArabicNum(s.tadabbur.length) : null) },
      { id: 'explore', title: 'القرآن بطريقة الاكتشاف', hint: 'اختار موضوع، وكل آية تفتح لك آية', icon: 'map', href: '/journey/explore', progress: (s) => of(TOPICS.filter((t) => (s.explored[t.id]?.length ?? 0) >= t.nodes.length).length, TOPICS.length) },
      { id: 'ask', title: 'القرآن يجيب عن سؤالك', hint: 'اكتب اللي شاغلك، وشوف آياته', icon: 'search', href: '/journey/ask' },
    ],
  },
  {
    title: 'مواقف وحكايات',
    items: [
      { id: 'moments', title: 'مكتبة المواقف', hint: 'موقف من السيرة يناسب حالك', icon: 'book', href: '/journey/moments', progress: (s) => of(s.moments.length, momentsAll) },
      { id: 'whatif', title: 'ماذا لو كنت مكانه؟', hint: 'اختار، وبعدها شوف اللي حصل', icon: 'bulb', href: '/journey/whatif', progress: (s) => of(Object.keys(s.scenes).length, SCENES.length) },
      { id: 'mistake', title: 'اكتشف الخطأ', hint: 'موقف فيه غلطة، تعرف تطلّعها؟', icon: 'options', href: '/journey/mistake', progress: (s) => of(Object.keys(s.mistakes).length, MISTAKES.length) },
    ],
  },
  {
    title: 'خطوات على مهلك',
    items: [
      { id: 'quit', title: 'تحدي الخروج من الذنب', hint: 'خطة هادية، وباب مفتوح كل يوم', icon: 'link', href: '/journey/quit' },
      { id: 'letter', title: 'رسالة إلى نفسي في المستقبل', hint: 'اكتبها دلوقتي، وافتحها بعدين', icon: 'edit', href: '/journey/letter', progress: (s) => (s.letters.length ? toArabicNum(s.letters.length) : null) },
      { id: 'impact', title: 'خريطة أثر الخير', hint: 'ستة أبواب يفضل أثرها', icon: 'leaf', href: '/journey/impact', progress: (s) => of(s.impact.length, tasksAll) },
      { id: 'secret', title: 'صندوق الأعمال الخفية', hint: 'أعمال لا يعلمها إلا الله', icon: 'lock', href: '/journey/secret' },
    ],
  },
]
/** All of them: the road of stages at the head of the page, the day's, and the groups. */
export const JOURNEY_COUNT = 1 + JOURNEY_TODAY.length + JOURNEY_GROUPS.reduce((n, g) => n + g.items.length, 0)
