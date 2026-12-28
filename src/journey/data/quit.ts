import type { Ref } from '../types'

/**
 * «تحدي الخروج من الذنب». It never asks what the sin is: only what
 * leads to it and what to do instead, chosen from lists with nothing typed,
 * so the plan holds no detail its owner would not want read.
 */
export const TRIGGERS = [
  'الفراغ', 'السهر', 'الموبايل في السرير', 'الوحدة', 'الزعل والضغط', 'الملل', 'صحبة معيّنة', 'مكان معيّن', 'بعد خناقة', 'آخر الليل',
] as const

export const ALTERNATIVES = [
  'أتوضا', 'أصلي ركعتين', 'أنزل أتمشى', 'أكلّم صاحب صالح', 'أتمرّن ١٠ دقايق', 'أقعد مع أهلي', 'أسمع قرآن', 'أشتغل في حاجة بإيدي', 'أسيب الموبايل في أوضة تانية', 'أذكر ربنا لحد ما تعدّي',
] as const

export const PLAN = [
  'قبل ما تبدأ يومي: أدعي ربنا يعينّي',
  'أبعد عن الموقف اللي بيجرّني',
  'أول ما أحس بالرغبة: أعمل البديل على طول',
  'أشغل الوقت الخطر بحاجة نافعة',
  'قبل النوم: أستغفر وأسجّل يومي',
] as const

/** Said on a day that held. */
export const HELD = [
  'الحمد لله، يوم كسبته. اشكر ربنا عليه.',
  'خطوة صغيرة وثابتة. كمّل بنفس الهدوء.',
  'كل يوم بيعدّي بيسهّل اللي بعده.',
]

/** Said after a slip: the door is open, and the days before it still count. */
export const SLIPPED: { text: string; ref: Ref }[] = [
  { text: 'الوقعة مش النهاية. توب دلوقتي، واللي فات من أيامك الحلوة لسه ليك.', ref: 'q:39:53' },
  { text: 'قوم اتوضا وصلّي ركعتين، واعمل حسنة ورا السيئة.', ref: 'q:11:114' },
  { text: 'الباب مفتوح بالليل وبالنهار. ارجع على طول، ما تستناش بكرة.', ref: 'r:437' },
  { text: 'راجع الموقف اللي سبق الوقعة، وغيّر فيه حاجة واحدة بكرة.', ref: 'q:3:135' },
]
export const QUIT_REFS: Ref[] = ['q:29:69', 'r:437']
