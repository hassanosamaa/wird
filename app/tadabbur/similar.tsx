import React, { useMemo, useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useSimilarDone, pairKey } from '@/store/similarDone'
import { SearchField, SegmentedControl, Stagger } from '@/components/ui'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { MEMORIZE_COVER, sectionById, surahName, toArabicNum } from '@/memorizeMap'
import { mutashabihat, type AyahRef, type IdenticalGroup, type SimilarPair } from '@/tadabburIndexes'

const TABS = [
  { value: 'similar' as const, label: 'متشابهة' },
  { value: 'identical' as const, label: 'متطابقة' },
]

/**
 * المتشابهات اللفظية — what a memoriser mixes up: pairs of ayat that share
 * most of their words, with the words that tell them apart lit up, and ayat
 * that recur word for word. All computed from the text; searchable by surah.
 */
export default function SimilarAyatScreen() {
  const router = useRouter()
  // Opened from a section card in the memorization map: only what touches
  // that section, with the section's own ayah shown first in each pair.
  const { section } = useLocalSearchParams<{ section?: string }>()
  const sec = section ? sectionById(section) : undefined
  const data = useMemo(() => {
    const all = mutashabihat()
    if (!section) return all
    return {
      similar: all.similar
        .filter((p) => p.a.section === section || p.b.section === section)
        .map((p) =>
          p.a.section === section
            ? p
            : { ...p, a: p.b, b: p.a, only_in_a: p.only_in_b, only_in_b: p.only_in_a }
        ),
      identical: all.identical.filter((g) => g.ayat.some((r) => r.section === section)),
    }
  }, [section])
  const [tab, setTab] = useState<'similar' | 'identical'>('similar')
  const [picked, setPicked] = useState(false)
  const effectiveTab = !picked && section && data.similar.length === 0 && data.identical.length > 0 ? 'identical' : tab
  const choose = (v: 'similar' | 'identical') => { setPicked(true); setTab(v) }
  const [q, setQ] = useState('')

  const t = q.trim()
  const pairs = t
    ? data.similar.filter((p) => p.a.surah_name.includes(t) || p.b.surah_name.includes(t))
    : data.similar
  const groups = t
    ? data.identical.filter((g) => g.ayat.some((a) => a.surah_name.includes(t)))
    : data.identical

  const open = (r: AyahRef) => {
    const [s, a] = r.ayah.split(':')
    router.push(`/quran/${s}?ayah=${a}&focusFrom=${a}&focusTo=${a}` as never)
  }

  const done = useSimilarDone((s) => s.done)
  const toggle = useSimilarDone((s) => s.toggle)
  const doneHere =
    data.similar.filter((p) => done[pairKey(p.a.ayah, p.b.ayah)]).length +
    data.identical.filter((g) => done[g.ayat[0].ayah]).length
  const totalHere = data.similar.length + data.identical.length

  // Pinned under the cover: the tabs and the search stay put while the
  // pairs scroll beneath them.
  const pinned = (
    <View style={st.top}>
      <SegmentedControl segments={TABS} selected={effectiveTab} onSelect={choose} />
      {section ? null : (
        <SearchField value={q} onChangeText={setQ} placeholder="ابحث باسم السورة" />
      )}
    </View>
  )

  const meta = `${toArabicNum(data.similar.length)} ${data.similar.length > 10 ? 'زوجًا متشابهًا' : 'أزواج متشابهة'} · ${toArabicNum(data.identical.length)} آية تتكرر بلفظها · راجعت ${toArabicNum(doneHere)} من ${toArabicNum(totalHere)}`
  const title = sec
    ? `متشابهات: ${sec.title}`
    : 'المتشابهات اللفظية'
  const subtitle = sec
    ? `سورة ${surahName(sec.surah)} · الآيات ${toArabicNum(sec.from)}–${toArabicNum(sec.to)} · ${meta}`
    : meta

  return effectiveTab === 'similar' ? (
    <CoverListPage
      cover={MEMORIZE_COVER}
      title={title}
      meta={subtitle}
      data={pairs}
      keyExtractor={(p) => `${p.a.ayah}-${p.b.ayah}`}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={8}
      pinned={pinned}
      extraData={done}
      renderItem={({ item, index }) => {
        const key = pairKey(item.a.ayah, item.b.ayah)
        return (
          <Stagger index={index}>
            <PairCard pair={item} onOpen={open} done={!!done[key]} onToggle={() => toggle(key)} />
          </Stagger>
        )
      }}
    />
  ) : (
    <CoverListPage
      cover={MEMORIZE_COVER}
      title={title}
      meta={subtitle}
      data={groups}
      keyExtractor={(g) => g.ayat[0].ayah}
      keyboardShouldPersistTaps="handled"
      pinned={pinned}
      extraData={done}
      renderItem={({ item, index }) => {
        const key = item.ayat[0].ayah
        return (
          <Stagger index={index}>
            <IdenticalCard group={item} onOpen={open} done={!!done[key]} onToggle={() => toggle(key)} />
          </Stagger>
        )
      }}
    />
  )
}

/** The words of an ayah, the ones in `marked` lit up. */
function Marked({ text, marked }: { text: string; marked: string[] }) {
  const { colors, typography } = useTokens()
  const hit = useMemo(() => new Set(marked.join(' ').split(/\s+/).filter(Boolean)), [marked])
  const words = text.split(/\s+/)
  return (
    <Text
      style={[st.ayah, { color: colors.textPrimary, fontFamily: typography.arabicQuran, fontSize: 20, lineHeight: 20 * 1.9 }]}
    >
      {words.map((w, i) => (
        <Text
          key={i}
          style={hit.has(w) ? { color: colors.secondary, backgroundColor: alpha(colors.secondary, 0.16) } : undefined}
        >
          {w}{i < words.length - 1 ? ' ' : ''}
        </Text>
      ))}
    </Text>
  )
}

/** Reviewed and settled, or not yet: the round tick at a card's corner. */
function Check({ done, onPress }: { done: boolean; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.85} accessibilityLabel={done ? 'إلغاء المراجعة' : 'راجعتها'}>
      <View
        style={[
          st.check,
          {
            backgroundColor: done ? alpha(colors.success, 0.16) : 'transparent',
            borderColor: done ? alpha(colors.success, 0.5) : alpha(colors.textSecondary, 0.35),
          },
        ]}
      >
        <Icon name="check" size={15} color={done ? colors.success : alpha(colors.textSecondary, 0.6)} />
      </View>
    </PressableScale>
  )
}

function Card({ children, done = false }: { children: React.ReactNode; done?: boolean }) {
  const { radius, colors } = useTokens()
  const glass = useGlass(done ? colors.success : undefined)
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  return (
    <View style={[st.card, { borderRadius: radius.xl, borderColor: glass.border, borderWidth: hair }]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      {children}
    </View>
  )
}

function Ref({ r, onOpen }: { r: AyahRef; onOpen: (r: AyahRef) => void }) {
  const { colors } = useTokens()
  const [, a] = r.ayah.split(':')
  return (
    <PressableScale onPress={() => onOpen(r)} haptic="Light" scaleTo={0.96}>
      <Text style={[st.ref, { color: colors.primary }]}>
        {r.surah_name} · {toArabicNum(a)} ↖
      </Text>
    </PressableScale>
  )
}

function PairCard({
  pair, onOpen, done, onToggle,
}: { pair: SimilarPair; onOpen: (r: AyahRef) => void; done: boolean; onToggle: () => void }) {
  const { colors } = useTokens()
  return (
    <Card done={done}>
      <View style={st.row}>
        <View
          style={[
            st.level,
            { backgroundColor: alpha(pair.level === 'قوي' ? colors.secondary : colors.textSecondary, 0.16) },
          ]}
        >
          <Text style={[st.levelTxt, { color: pair.level === 'قوي' ? colors.secondary : colors.textSecondary }]}>
            تشابه {pair.level}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <Check done={done} onPress={onToggle} />
      </View>
      <Ref r={pair.a} onOpen={onOpen} />
      <Marked text={pair.a.text} marked={pair.only_in_a} />
      <View style={[st.divider, { backgroundColor: alpha(colors.textSecondary, 0.2) }]} />
      <Ref r={pair.b} onOpen={onOpen} />
      <Marked text={pair.b.text} marked={pair.only_in_b} />
    </Card>
  )
}

function IdenticalCard({
  group, onOpen, done, onToggle,
}: { group: IdenticalGroup; onOpen: (r: AyahRef) => void; done: boolean; onToggle: () => void }) {
  const { colors } = useTokens()
  return (
    <Card done={done}>
      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <Marked text={group.ayat[0].text} marked={[]} />
        </View>
        <Check done={done} onPress={onToggle} />
      </View>
      <Text style={[st.count, { color: colors.textSecondary }]}>
        تتكرر {toArabicNum(group.count)} مرات
      </Text>
      <View style={st.refs}>
        {group.ayat.map((r) => <Ref key={r.ayah} r={r} onOpen={onOpen} />)}
      </View>
    </Card>
  )
}

const st = StyleSheet.create({
  top: { gap: 10 },
  card: { overflow: 'hidden', padding: 16, gap: 8, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  level: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  levelTxt: { fontSize: 11.5, fontWeight: '800' },
  ref: { fontSize: 12.5, fontWeight: '800', textAlign: 'left', writingDirection: 'rtl' },
  ayah: { textAlign: 'left', writingDirection: 'rtl' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  count: { fontSize: 12.5, textAlign: 'left', writingDirection: 'rtl' },
  refs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
})
