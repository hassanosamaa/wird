import type { Ref } from '../types'
import type { IconName } from '@/components/Icons'

/** «مكتبة المواقف»: the seerah and the Companions, by the state the reader is in. */
export interface Moment {
  id: string
  title: string
  /** The story, as the app's seerah or Companions tell it. */
  story: Ref[]
  /** An ayah or a hadith that goes with it. */
  proof?: Ref
  lesson: string
}
export interface MomentState { id: string; title: string; icon: IconName; hint: string; moments: Moment[] }

export const MOMENT_STATES: MomentState[] = [
  {
    id: 'sad', title: 'لما تحزن', icon: 'moon', hint: 'الحزن مرّ على أحب الناس إلى الله',
    moments: [
      { id: 'khadijah', title: 'عام الحزن', story: ['s:12:4', 's:12:5'], lesson: 'الحزن على اللي بنحبهم مش ضعف إيمان. والوفاء إنك تفضل فاكرهم بالخير.' },
      { id: 'better', title: 'خيرٌ منها', story: ['c:umm-salamah:2'], proof: 'u:72', lesson: 'قول الدعاء حتى لو قلبك مش شايف العوض. العوض من عند ربنا مش من توقّعك.' },
      { id: 'notleft', title: 'لم يتركه الله', story: ['s:4:10'], proof: 'q:93:3-5', lesson: 'كل ما باب اتقفل، بُص مين ربنا بعتهولك. اكتب اسم واحد واشكره.' },
    ],
  },
  {
    id: 'fear', title: 'لما تخاف', icon: 'lock', hint: 'الطمأنينة بتيجي من اللي معاك',
    moments: [
      { id: 'cave', title: 'ما ظنك باثنين؟', story: ['s:15:8'], proof: 'q:9:40', lesson: 'الخطر كان على بعد خطوة، والطمأنينة جت من معيّة ربنا. خد بالأسباب وسيب الباقي عليه.' },
      { id: 'support', title: 'كلا والله ما يخزيك الله', story: ['c:khadijah:1'], lesson: 'لما تخاف، افتكر الخير اللي عملته. ولما حد جنبك يخاف، فكّره بخيره.' },
      { id: 'hunayn', title: 'الثبات يوم حنين', story: ['s:31:2', 's:31:3'], proof: 'q:9:26', lesson: 'المفاجأة بتهز أي حد. اللي بيفرق إنك ترجع بسرعة لما تسمع النداء.' },
    ],
  },
  {
    id: 'fail', title: 'لما تفشل', icon: 'repeat', hint: 'اللي شكله نهاية ممكن يكون بداية',
    moments: [
      { id: 'taif', title: 'الرجوع من الطائف', story: ['s:12:6', 's:12:7'], proof: 'r:643', lesson: 'اترفض أقبح رفض، وفضل يرجو الخير لأولادهم. ما تحكمش على تعبك من أول نتيجة.' },
      { id: 'hudaybiyah', title: 'فتح في شكل خسارة', story: ['s:26:5'], proof: 'q:48:1', lesson: 'اللي شافوه خسارة، ربنا سمّاه فتح. استنى قبل ما تسمّي اللي حصل لك.' },
      { id: 'uhud', title: 'بعد أُحد', story: ['s:19:3', 's:20:1'], proof: 'q:3:139', lesson: 'الغلطة حصلت، وتاني يوم خرجوا تاني. اتعلّم منها وقوم.' },
    ],
  },
  {
    id: 'wronged', title: 'لما تتعرض للظلم', icon: 'tahlil', hint: 'الحق ما بيضيعش عند ربنا',
    moments: [
      { id: 'ifk', title: 'البراءة من فوق سبع سماوات', story: ['s:22:4', 's:22:5'], proof: 'q:24:12', lesson: 'صبر جميل والله المستعان. وظن بالناس الخير لما تسمع عنهم كلام.' },
      { id: 'freed', title: 'اذهبوا فأنتم الطلقاء', story: ['s:30:4'], proof: 'r:603', lesson: 'العفو وانت قادر هو العفو بجد. وممكن يفتح قلوب ما تفتحهاش القوة.' },
      { id: 'boycott', title: 'ثلاث سنين في الشِّعب', story: ['s:12:0', 's:12:1'], proof: 'q:14:42', lesson: 'الظلم له آخر. ولو شفت مظلوم، كن من اللي قاموا يشقّوا الصحيفة.' },
      { id: 'journey', title: 'سنة من البكاء', story: ['c:umm-salamah:1'], lesson: 'الفرج ممكن ييجي على إيد حد ما كنتش تتوقعه.' },
    ],
  },
  {
    id: 'angry', title: 'لما تغضب', icon: 'flame', hint: 'القوة إنك تملك نفسك',
    moments: [
      { id: 'unays', title: 'يا أُنيس', story: ['c:anas:2', 'c:anas:1'], proof: 'r:639', lesson: 'غلطة الصغير اتقابلت بضحكة. قبل ما تزعق، اسأل بهدوء.' },
      { id: 'stone', title: 'خلاف على الحجر الأسود', story: ['s:6:6', 's:6:8'], lesson: 'الحل اللي يشارك فيه الكل بيطفي الغضب. دوّر على طرف توب لكل واحد.' },
      { id: 'khalid', title: 'القائد لما اتعزل', story: ['c:khalid:3'], proof: 'r:647', lesson: 'لو الشغل لله، المنصب مش هيفرق. اسأل نفسك: أنا زعلان لله ولا لنفسي؟' },
    ],
  },
  {
    id: 'patience', title: 'لما تحتاج الصبر', icon: 'timer', hint: 'صبر ساعة ورا ساعة',
    moments: [
      { id: 'bilal', title: 'أحدٌ.. أحد', story: ['c:bilal:1', 'c:bilal:2'], lesson: 'كلمة واحدة ثبّتته. اختار ذكر واحد وتمسّك بيه وقت الشدة.' },
      { id: 'yasir', title: 'صبرًا آل ياسر', story: ['c:ammar:1'], proof: 'q:2:155-157', lesson: 'الموعد الجنة. الصبر بيهون لما تفتكر آخره.' },
      { id: 'khabbab', title: 'ولكنكم تستعجلون', story: ['s:9:9'], proof: 'q:3:200', lesson: 'التعب حقيقي، والاستعجال مفهوم، والوعد جاي.' },
      { id: 'trench', title: 'الحفر في البرد', story: ['s:23:2'], lesson: 'اشتغلوا وهم جعانين، وكانوا بينشدوا سوا. الصبر مع صحبة أسهل.' },
    ],
  },
]
export const stateById = (id: string) => MOMENT_STATES.find((x) => x.id === id)
export const momentById = (id: string) => MOMENT_STATES.flatMap((x) => x.moments).find((m) => m.id === id)
