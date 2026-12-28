import type { Href, Ref } from '../types'
import type { IconName } from '@/components/Icons'

/** «خريطة أثر الخير»: six doors, each with things to do that turn a wish into a deed. */
export interface ImpactTask { id: string; text: string; href?: Href }
export interface ImpactDoor { id: string; title: string; icon: IconName; aim: string; refs: Ref[]; tasks: ImpactTask[] }

export const IMPACT: ImpactDoor[] = [
  {
    id: 'knowledge', title: 'علم نافع', icon: 'school',
    aim: 'اتعلّم حاجة صح، ووصّلها لغيرك.',
    refs: ['r:949', 'r:173'],
    tasks: [
      { id: 'one', text: 'اتعلّم حديث واحد بشرحه', href: '/hadith' },
      { id: 'pass', text: 'اشرح لحد في بيتك حاجة اتعلمتها النهارده' },
      { id: 'share', text: 'ابعت معلومة دينية متأكد من مصدرها لصاحبك' },
      { id: 'skill', text: 'علّم حد مهارة تنفعه في شغله أو دراسته' },
      { id: 'book', text: 'اهدي كتاب نافع أو سيبه في مكان ناس تقراه' },
    ],
  },
  {
    id: 'charity', title: 'صدقة جارية', icon: 'leaf',
    aim: 'حاجة تفضل شغالة بعد ما تعملها.',
    refs: ['r:949', 'u:91'],
    tasks: [
      { id: 'water', text: 'شارك في سبيل مية أو كولدير، ولو بجزء بسيط' },
      { id: 'tree', text: 'ازرع شجرة أو نبتة ناس تستفيد منها' },
      { id: 'mushaf', text: 'حط مصحف في مسجد محتاج' },
      { id: 'monthly', text: 'خصّص مبلغ ثابت كل شهر حتى لو صغير' },
      { id: 'parent', text: 'اعمل صدقة جارية بنيّة حد من أهلك' },
    ],
  },
  {
    id: 'parents', title: 'بر الوالدين', icon: 'heart',
    aim: 'أقرب باب ليك، ومفتوح كل يوم.',
    refs: ['q:17:23-24', 'r:316'],
    tasks: [
      { id: 'call', text: 'كلّمهم واسمعهم من غير ما تستعجل' },
      { id: 'need', text: 'اسأل: محتاجين إيه؟ واعمله النهارده' },
      { id: 'kiss', text: 'بوس إيدهم أو راسهم' },
      { id: 'dua', text: 'ادعيلهم في سجودك، عايشين أو متوفيين' },
      { id: 'friend', text: 'اسأل على صاحب قديم ليهم' },
    ],
  },
  {
    id: 'kin', title: 'صلة الرحم', icon: 'home',
    aim: 'توصل اللي بعد، حتى لو ما وصلكش.',
    refs: ['r:322', 'r:319'],
    tasks: [
      { id: 'far', text: 'كلّم قريب بقالك شهور ما كلمتوش' },
      { id: 'visit', text: 'رتّب زيارة عائلية الأسبوع ده' },
      { id: 'mend', text: 'ابدأ انت مع قريب بينكم زعل' },
      { id: 'help', text: 'ساعد قريب محتاج من غير ما تحرجه' },
      { id: 'group', text: 'اسأل عن مريض أو كبير سن في العيلة' },
    ],
  },
  {
    id: 'people', title: 'نفع الناس', icon: 'jamaah',
    aim: 'اللي في حاجة أخوه، ربنا في حاجته.',
    refs: ['r:233', 'r:122'],
    tasks: [
      { id: 'road', text: 'شيل حاجة بتأذي الناس من الطريق' },
      { id: 'carry', text: 'ساعد حد شايل حاجة تقيلة أو محتاج توصيلة' },
      { id: 'sick', text: 'زور مريض أو كلّمه' },
      { id: 'debt', text: 'سهّل على حد عليه فلوس ليك' },
      { id: 'time', text: 'ادّي ساعة من وقتك لعمل تطوعي' },
    ],
  },
  {
    id: 'teach', title: 'تعليم القرآن', icon: 'mushaf',
    aim: 'آية تعلّمها تفضل ماشية من واحد للتاني.',
    refs: ['r:993', 'r:174'],
    tasks: [
      { id: 'child', text: 'حفّظ طفل سورة قصيرة' },
      { id: 'fatiha', text: 'ساعد حد يصحّح قراءة الفاتحة' },
      { id: 'tajweed', text: 'اتعلّم حكم تجويد عشان تعلّمه', href: '/tajweed' },
      { id: 'circle', text: 'اقرا مع أهلك صفحة سوا' },
      { id: 'support', text: 'ساعد في مصاريف طالب قرآن أو حلقة تحفيظ' },
    ],
  },
]
export const doorById = (id: string) => IMPACT.find((d) => d.id === id)
