import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '@/components/Icons'
import { EMBER, EmberScreen, EmberCard, EmberChip, EmberButton, emberSheet } from '@/components/EmberTheme'
import { CATEGORIES, EXTRA_SECS, LADDER_LENGTH, LEVELS, MEDALS, STAGE_NAMES } from '@/trivia'
import { Medal } from '@/components/Medal'
import { PressableScale } from '@/components/PressableScale'
import { showAlert } from '@/components/AppAlert'
import { TRIVIA_LEVEL_POUNDS } from '@/wallet/config'
import { levelOpen, levelsWon, useTrivia } from '@/store/trivia'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The landing: the levels, each fifteen questions with a medal at every
 * fifth, the clock shorter and the tries fewer as they climb. The rules,
 * the lifelines and what each level is worth are set out here.
 */
export default function TriviaHomeScreen() {
  const router = useRouter()
  const played = useTrivia((s) => s.played) ?? 0
  const open = useTrivia((s) => s.open) ?? 1
  const best = useTrivia((s) => s.best) ?? {}
  const play = (level: number) => {
    if (!levelOpen(open, level)) {
      showAlert('المستوى مقفول', `اكسب الوسام الدهبي في المستوى ${toArabicNum(level - 1)} الأول`)
      return
    }
    router.push({ pathname: '/trivia/play', params: { level: String(level) } } as never)
  }

  return (
    <EmberScreen right={<EmberChip label={`لعبت ${toArabicNum(played)} مرة`} icon="trophy" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* ── The call ────────────────────────────────────────────────────── */}
        <View style={s.hero}>
          <View style={s.heroBadge}>
            <Icon name="trophy" size={30} color={EMBER.text} />
          </View>
          <Text style={[s.kicker, { color: EMBER.muted }]}>• مسابقة معلومات دينية</Text>
          <Text style={[s.title, { color: EMBER.text }]}>سلّم العلم</Text>
          <Text style={[s.lead, { color: EMBER.muted }]}>
            {toArabicNum(LADDER_LENGTH)} سؤال من {CATEGORIES.map((c) => c.nameAr).join(' و')}، أسئلة جديدة كل مرة.
            كل ما تطلع لفوق الوقت بيقل والغلط بيبقى أغلى. اجمع الأوسمة!
          </Text>
          <EmberButton label={`العب المستوى ${toArabicNum(open)}`} icon="play" onPress={() => play(open)} kind="white" style={s.cta} />
        </View>

        {/* ── Levels won ──────────────────────────────────────────────────── */}
        <EmberCard style={s.best}>
          <Text style={[s.bestNum, { color: EMBER.gold }]}>{toArabicNum(levelsWon(best))} / {toArabicNum(LEVELS.length)}</Text>
          <Text style={[s.bestLabel, { color: EMBER.muted }]}>مستويات كسبت فيها الوسام الدهبي</Text>
        </EmberCard>

        {/* ── The levels ──────────────────────────────────────────────────── */}
        <EmberCard style={s.card}>
          <Head icon="timer" title="المستويات" />
          <Text style={[s.small, { color: EMBER.muted }]}>
            كل مستوى {toArabicNum(LADDER_LENGTH)} سؤال: {STAGE_NAMES.join(' ثم ')}. اكسب الوسام الدهبي يتفتح اللي بعده، بوقت أقل وغلط أغلى.
          </Text>
          {LEVELS.map((L, k) => {
            const n = k + 1
            const isOpen = levelOpen(open, n)
            const medal = best[n] ?? 0
            const won = medal >= 3
            return (
              <PressableScale key={n} onPress={() => play(n)} haptic="Light" scaleTo={0.98} accessibilityLabel={`المستوى ${n}${isOpen ? '' : '، مقفول'}`}>
                <View style={[s.level, { borderColor: n === open ? EMBER.gold : EMBER.border, opacity: isOpen ? 1 : 0.5 }]}>
                  <View style={[s.levelNum, { backgroundColor: won ? EMBER.gold : EMBER.card2 }]}>
                    {isOpen ? (
                      <Text style={[s.levelNumTxt, { color: won ? '#0C0907' : EMBER.gold }]}>{toArabicNum(n)}</Text>
                    ) : (
                      <Icon name="lock" size={14} color={EMBER.muted} />
                    )}
                  </View>
                  <View style={s.flex}>
                    <Text style={[s.rowLead, { color: EMBER.text }]}>
                      {L.secs.map(toArabicNum).join(' / ')} ثانية
                    </Text>
                    <Text style={[s.rowSide, { color: EMBER.muted }]}>
                      المحاولات {L.tries.map(toArabicNum).join(' / ')}
                      {` · ${toArabicNum(TRIVIA_LEVEL_POUNDS[k] ?? 0)} جنيه`}
                    </Text>
                  </View>
                  {medal ? <Medal tier={medal} glyph={{ app: 'trophy' }} size={26} /> : null}
                </View>
              </PressableScale>
            )
          })}
          <Text style={[s.small, { color: EMBER.muted }]}>
            لو اخترت غلط ولسه معاك محاولة، الاختيار يتقفل وتكمّل بباقي الوقت. لو خلصت محاولاتك أو الوقت خلص، اللعبة بتخلص وبتاخد آخر وسام وصلت له.
          </Text>
        </EmberCard>

        {/* ── The lifelines ───────────────────────────────────────────────── */}
        <EmberCard style={s.card}>
          <Head icon="bulb" title="وسائل المساعدة (كل واحدة مرة في اللعبة كلها)" />
          {[
            ['حذف إجابتين (٥٠:٥٠)', 'بيشيل اختيارين غلط'],
            ['رأي الجمهور', 'نسبة لكل اختيار، والجمهور ممكن يغلط في الصعب'],
            ['اتصل بصديق', 'رأيه ودرجة ثقته'],
            ['وقت إضافي', `يزوّد ${toArabicNum(EXTRA_SECS)} ثانية للسؤال`],
          ].map(([name, how]) => (
            <View key={name} style={s.row}>
              <Text style={[s.rowLead, { color: EMBER.text }]}>{name}</Text>
              <Text style={[s.rowSide, { color: EMBER.muted }]}>{how}</Text>
            </View>
          ))}
        </EmberCard>

        {/* ── The medals ──────────────────────────────────────────────────── */}
        <EmberCard style={s.card}>
          <Head icon="trophy" title="الأوسمة" />
          <View style={s.medals}>
            {MEDALS.map((m) => (
              <View key={m.tier} style={s.medalCol}>
                <Medal tier={m.tier} glyph={{ app: 'trophy' }} size={44} />
                <Text style={[s.rowLead, { color: m.color }]}>{m.name}</Text>
                <Text style={[s.rowSide, { color: EMBER.muted }]}>السؤال {toArabicNum(m.at)}</Text>
              </View>
            ))}
          </View>
          <Text style={[s.small, { color: EMBER.muted }]}>
            الوسام اللي تكسبه محدش ياخده منك حتى لو خسرت بعده. الوسام الدهبي يعني كسبت المستوى.
          </Text>
          <Text style={[s.small, { color: EMBER.text }]}>
            كل مستوى تكسبه لأول مرة بجايزة في محفظتك: {TRIVIA_LEVEL_POUNDS.map((p, k) => `المستوى ${toArabicNum(k + 1)} = ${toArabicNum(p)} جنيه`).join('، ')}.
          </Text>
        </EmberCard>
      </ScrollView>
    </EmberScreen>
  )
}

function Head({ icon, title }: { icon: 'timer' | 'bulb' | 'trophy'; title: string }) {
  return (
    <View style={s.head}>
      <View style={s.headIcon}>
        <Icon name={icon} size={16} color={EMBER.text} />
      </View>
      <Text style={[s.headTitle, { color: EMBER.text }]}>{title}</Text>
    </View>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  body: { paddingHorizontal: 18, paddingBottom: 160, gap: 14 },

  hero: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  heroBadge: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: E.wash2, borderWidth: 1, borderColor: E.border, marginBottom: 18,
  },
  kicker: { fontSize: 12.5, fontWeight: '600' },
  title: { fontSize: 34, fontWeight: '800', marginTop: 6 },
  lead: { fontSize: 13.5, lineHeight: 22, textAlign: 'center', marginTop: 10, paddingHorizontal: 8 },
  cta: { marginTop: 20 },

  best: { alignItems: 'center', paddingVertical: 20 },
  bestNum: { fontSize: 38, fontWeight: '800' },
  bestLabel: { fontSize: 13, fontWeight: '700', marginTop: 2 },

  card: { gap: 10 },
  flex: { flex: 1 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1.5 },
  levelNum: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  levelNumTxt: { fontSize: 15, fontWeight: '800' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  headIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: E.wash },
  headTitle: { flex: 1, fontSize: 15, fontWeight: '700', textAlign: 'left' },
  row: { gap: 2 },
  rowLead: { fontSize: 14, fontWeight: '700', textAlign: 'left' },
  rowSide: { fontSize: 12.5, textAlign: 'left' },
  small: { fontSize: 12.5, lineHeight: 20, textAlign: 'left' },

  medals: { flexDirection: 'row', justifyContent: 'space-around' },
  medalCol: { alignItems: 'center', gap: 4 },
}))
