import React from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { CoverBackdrop, GlassLayers, useGlass } from '@/components/CoverPage'
import {
  MEMORIZE_COVER, ayahCountOf, flowOf, relatedCount, similarCountOf, surahInfo, surahName, toArabicNum,
  type SectionFlow,
  type MemSection, type PlanBranch, type PlanNode,
} from '@/memorizeMap'

const SPINE = 28

/**
 * A surah drawn as a mind map: the surah at the root with how much of it is
 * memorized, its thematic sections hanging off a spine below it in order.
 *
 * - Tapping a section opens the mushaf on its first ayah.
 * - The round button on a section marks it memorized, or unmarks it.
 * - The root's button marks (or unmarks) the whole surah at once.
 * - «مرتبط» opens the section's thematic links to other surahs.
 */
export function SectionMindMap({
  branches,
  memorized,
  onOpenAyah,
  onOpenRelated,
  onToggle,
  onToggleAll,
  onOpenSimilar,
  onRecite,
}: {
  branches: PlanBranch[]
  memorized: Record<string, true>
  /** `to` given: that range stays clear in the mushaf, the rest blurred. */
  onOpenAyah: (surah: number, ayah: number, to?: number) => void
  onOpenRelated: (section: MemSection) => void
  onToggle: (section: MemSection) => void
  onToggleAll: (ids: string[], allDone: boolean) => void
  /** The similar ayat that touch a section — what a memoriser mixes up. */
  onOpenSimilar?: (section: MemSection) => void
  /** Recite a section from memory and have it checked, word by word. */
  onRecite?: (surah: number, from: number, to: number) => void
}) {
  return (
    <View style={s.wrap}>
      {branches.map((b) => {
        const ids = b.nodes.map((n) => n.section.id)
        const done = ids.filter((id) => memorized[id]).length
        return (
          <View key={b.surah}>
            <RootNode
              surah={b.surah}
              done={done}
              total={ids.length}
              onPress={() => onOpenAyah(b.surah, b.nodes[0]?.from ?? 1)}
              onToggleAll={() => onToggleAll(ids, done === ids.length)}
            />
            <View style={s.branches}>
              {b.nodes.map((n, i) => {
                const last = i === b.nodes.length - 1
                const flow = last ? null : flowOf(n.section.id)
                return (
                  <React.Fragment key={n.section.id}>
                    <BranchNode
                      node={n}
                      index={i}
                      first={i === 0}
                      last={last}
                      done={!!memorized[n.section.id]}
                      onPress={() => onOpenAyah(n.section.surah, n.from, n.to)}
                      onRelated={() => onOpenRelated(n.section)}
                      onSimilar={onOpenSimilar ? () => onOpenSimilar(n.section) : undefined}
                      onRecite={onRecite ? () => onRecite(n.section.surah, n.from, n.to) : undefined}
                      onToggle={() => onToggle(n.section)}
                    />
                    {flow ? <FlowLink flow={flow} /> : null}
                  </React.Fragment>
                )
              })}
            </View>
          </View>
        )
      })}
    </View>
  )
}

/** The «حفظ» picture blurred behind the memorization page. */
export function MemorizeBackdrop() {
  return <CoverBackdrop cover={MEMORIZE_COVER} />
}

/* ─────────────────────────────── root ─────────────────────────────── */

function RootNode({
  surah, done, total, onPress, onToggleAll,
}: { surah: number; done: number; total: number; onPress: () => void; onToggleAll: () => void }) {
  const { colors, radius } = useTokens()
  const all = total > 0 && done === total
  const pct = total ? done / total : 0
  const glass = useGlass(all ? colors.success : undefined)
  const info = surahInfo(surah)

  return (
    <View
      style={[
        s.root,
        { borderRadius: radius.card, borderColor: glass.border },
      ]}
    >
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.card} />

      <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
        <View style={s.rootRow}>
          <View style={[s.rootBadge, { backgroundColor: all ? colors.success : colors.primary }]}>
            {all ? (
              <Icon name="check" size={20} color={colors.textOnPrimary} />
            ) : (
              <Text style={[s.rootBadgeTxt, { color: colors.textOnPrimary }]}>{toArabicNum(surah)}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.rootTitle, { color: colors.textPrimary }]}>سورة {surahName(surah)}</Text>
            <Text style={[s.rootMeta, { color: colors.textSecondary }]}>
              {all
                ? 'أتممت حفظها كاملة، بارك الله فيك'
                : done === 0
                  ? `${toArabicNum(total)} مقاطع · لم تعلّم شيئًا بعد`
                  : `حفظت ${toArabicNum(done)} من ${toArabicNum(total)} مقاطع`}
            </Text>
          </View>
          {/* The whole surah memorized, or not — a small round tick. */}
          <PressableScale
            onPress={onToggleAll}
            haptic="Medium"
            scaleTo={0.85}
            accessibilityLabel={all ? 'إلغاء تعليم السورة' : 'علّم السورة كلها محفوظة'}
          >
            <View
              style={[
                s.rootIcon,
                {
                  backgroundColor: all ? colors.success : 'transparent',
                  borderColor: all ? colors.success : colors.borderControl,
                },
              ]}
            >
              <Icon name="done" size={18} color={all ? colors.textOnPrimary : colors.textSecondary} />
            </View>
          </PressableScale>
        </View>
      </PressableScale>

      <View style={[s.track, { backgroundColor: alpha(colors.textSecondary, 0.15) }]}>
        <View
          style={[s.fill, { width: `${Math.round(pct * 100)}%`, backgroundColor: colors.success }]}
        />
      </View>

      {info ? (
        <View style={[s.thread, { borderTopColor: alpha(colors.textSecondary, 0.18) }]}>
          {/* What the surah is: where it came down, when, and how long. */}
          <View style={s.metaChips}>
            <MetaChip label={info.place} strong />
            <MetaChip label={`ترتيب النزول ${toArabicNum(info.nuzul_order)}`} />
            <MetaChip label={`${toArabicNum(ayahCountOf(surah))} آية`} />
          </View>

          {info.thread ? (
            <>
              <Text style={[s.threadLabel, { color: colors.secondary }]}>محور السورة</Text>
              <Text style={[s.threadTxt, { color: colors.textPrimary }]}>{info.thread}</Text>
            </>
          ) : null}

        </View>
      ) : null}
    </View>
  )
}

function MetaChip({ label, strong = false }: { label: string; strong?: boolean }) {
  const { colors } = useTokens()
  return (
    <View
      style={[
        s.metaChip,
        {
          backgroundColor: strong ? alpha(colors.secondary, 0.18) : alpha(colors.textSecondary, 0.1),
          borderColor: strong ? alpha(colors.secondary, 0.45) : 'transparent',
        },
      ]}
    >
      <Text style={[s.metaChipTxt, { color: strong ? colors.secondary : colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  )
}

/* ───────────────────────── the link between two sections ───────────────────────── */

/**
 * What ties a section to the one after it, set on the spine between their
 * cards: a diamond where the link sits, the kind of link (تفصيل، مقابلة…) as
 * a small gold label, and the sentence that explains it in full. So the stories of the surah read as one thread, not a list.
 */
function FlowLink({ flow }: { flow: SectionFlow }) {
  const { colors, radius } = useTokens()
  const line = alpha(colors.primary, 0.3)
  return (
    <View style={s.flowRow}>
      <View style={s.spineCol}>
        <View style={[s.spine, { backgroundColor: line, top: 0, bottom: 0 }]} />
        <View
          style={[
            s.diamond,
            { backgroundColor: colors.secondary, borderColor: alpha(colors.bgFrom, 0.9) },
          ]}
        />
      </View>
      <View style={s.flowBody}>
        <View
          style={[
            s.flowCard,
            {
              borderRadius: radius.lg,
              borderColor: alpha(colors.secondary, 0.35),
              backgroundColor: alpha(colors.secondary, 0.08),
            },
          ]}
        >
          <View style={s.flowHead}>
            <View style={[s.flowType, { backgroundColor: alpha(colors.secondary, 0.18) }]}>
              <Text style={[s.flowTypeTxt, { color: colors.secondary }]}>{flow.type}</Text>
            </View>
            <Text style={[s.flowHint, { color: alpha(colors.textSecondary, 0.8) }]}>
              ↓ الصلة بالمقطع التالي
            </Text>
          </View>
          <Text
            style={[s.flowTxt, { color: colors.textSecondary }]}
          >
            {flow.relation}
          </Text>
        </View>
      </View>
    </View>
  )
}

/* ────────────────────────────── a section ────────────────────────────── */

/**
 * One section: a quiet, flat card — its number, its title in a comfortable
 * size, one muted line under it, and the tick on the far side. No shadow, no
 * coloured stripe; memorized is told by a soft green edge and the tick alone.
 */
function BranchNode({
  node, index, first, last, done, onPress, onRelated, onToggle, onSimilar, onRecite,
}: {
  node: PlanNode
  index: number
  first: boolean
  last: boolean
  done: boolean
  onPress: () => void
  onRelated: () => void
  onSimilar?: () => void
  onRecite?: () => void
  onToggle: () => void
}) {
  const { colors, radius } = useTokens()
  const { section } = node
  const links = relatedCount(section.id)
  const similar = similarCountOf(section.id)
  const line = alpha(colors.textPrimary, 0.22)
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const count = node.to - node.from + 1
  const glass = useGlass(done ? colors.success : undefined)

  return (
    <View style={s.branch}>
      {/* A thin spine on the reading (right) side, a dot where the card hangs. */}
      <View style={s.spineCol}>
        <View
          style={[
            s.spine,
            { backgroundColor: line, top: first ? -16 : 0, bottom: last ? '50%' : 0 },
          ]}
        />
        <View style={[s.twig, { backgroundColor: line }]} />
        <View
          style={[
            s.dot,
            {
              backgroundColor: done ? colors.success : alpha(colors.bgFrom, 0.85),
              borderColor: done ? colors.success : alpha(colors.primary, 0.55),
            },
          ]}
        />
      </View>

      <View style={s.cardCol}>
        <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985}>
          <View style={[s.card, { borderRadius: radius.xl, borderColor: glass.border, borderWidth: hair }]}>
            <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
            <Text style={[s.num, { color: done ? colors.success : colors.quranOrnament }]}>
              {toArabicNum(index + 1)}
            </Text>

            <View style={s.body}>
              <Text style={[s.title, { color: colors.textPrimary }]}>
                {section.title}
              </Text>
              <Text style={[s.meta, { color: colors.textSecondary }]}>
                الآيات {toArabicNum(node.from)}–{toArabicNum(node.to)}
                {'  ·  '}
                {count === 1
                  ? 'آية واحدة'
                  : count === 2
                    ? 'آيتان'
                    : `${toArabicNum(count)} ${count > 10 ? 'آية' : 'آيات'}`}
              </Text>
              {links > 0 || (similar > 0 && onSimilar) || onRecite ? (
                <View style={s.chips}>
                  {links > 0 ? (
                    <PressableScale onPress={onRelated} haptic="Light" scaleTo={0.94}>
                      <View style={s.link}>
                        <Icon name="link" size={13} color={colors.secondary} />
                        <Text style={[s.linkTxt, { color: colors.secondary }]}>
                          مرتبط بـ {toArabicNum(links)} مواضع
                        </Text>
                      </View>
                    </PressableScale>
                  ) : null}
                  {onRecite ? (
                    <PressableScale onPress={onRecite} haptic="Light" scaleTo={0.94} accessibilityLabel="سمّع المقطع من حفظك">
                      <View style={s.link}>
                        <Icon name="mic" size={13} color={colors.primary} />
                        <Text style={[s.linkTxt, { color: colors.primary }]}>سمّع</Text>
                      </View>
                    </PressableScale>
                  ) : null}
                  {similar > 0 && onSimilar ? (
                    <PressableScale onPress={onSimilar} haptic="Light" scaleTo={0.94}>
                      <View style={s.link}>
                        <Icon name="repeat" size={13} color={colors.primary} />
                        <Text style={[s.linkTxt, { color: colors.primary }]}>
                          متشابهات {toArabicNum(similar)}
                        </Text>
                      </View>
                    </PressableScale>
                  ) : null}
                </View>
              ) : null}
            </View>

            <PressableScale
              onPress={onToggle}
              haptic="Medium"
              scaleTo={0.85}
              accessibilityLabel={done ? 'إلغاء التعليم' : 'علّمه محفوظًا'}
            >
              <View
                style={[
                  s.check,
                  {
                    backgroundColor: done ? alpha(colors.success, 0.16) : 'transparent',
                    borderColor: done ? alpha(colors.success, 0.5) : alpha(colors.textSecondary, 0.3),
                  },
                ]}
              >
                <Icon
                  name="check"
                  size={15}
                  color={done ? colors.success : alpha(colors.textSecondary, 0.6)}
                />
              </View>
            </PressableScale>
          </View>
        </PressableScale>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  thread: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  metaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  metaChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  metaChipTxt: { fontSize: 12, fontWeight: '700' },
  threadLabel: { fontSize: 12, fontWeight: '800', textAlign: 'left', writingDirection: 'rtl' },
  threadTxt: { fontSize: 13.5, lineHeight: 23, textAlign: 'left', writingDirection: 'rtl' },

  flowRow: { flexDirection: 'row', alignItems: 'stretch' },
  diamond: {
    width: 12, height: 12, borderWidth: 2, borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  flowBody: { flex: 1, paddingVertical: 2, paddingStart: 14 },
  flowCard: { borderWidth: 1, borderStyle: 'dashed', paddingVertical: 10, paddingHorizontal: 12, gap: 6 },
  flowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flowType: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  flowTypeTxt: { fontSize: 12, fontWeight: '800' },
  flowHint: { fontSize: 11.5 },
  flowTxt: { fontSize: 12.5, lineHeight: 21, textAlign: 'left', writingDirection: 'rtl' },

  wrap: { gap: 24 },

  root: { borderWidth: 1, padding: 16, gap: 14, overflow: 'hidden' },
  rootRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rootBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  rootBadgeTxt: { fontSize: 15, fontWeight: '800' },
  rootTitle: { fontSize: 18, fontWeight: '800', textAlign: 'left', writingDirection: 'rtl' },
  rootMeta: { fontSize: 13, marginTop: 3, textAlign: 'left', writingDirection: 'rtl' },
  rootIcon: {
    width: 38, height: 38, borderRadius: 19, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },

  branches: { paddingTop: 16 },
  branch: { flexDirection: 'row', alignItems: 'stretch' },
  spineCol: { width: SPINE, alignItems: 'center', justifyContent: 'center' },
  spine: { position: 'absolute', width: 1.5, start: SPINE / 2 - 0.75 },
  twig: { position: 'absolute', height: 1.5, start: SPINE / 2, end: 0, top: '50%', marginTop: -0.75 },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 1.5 },
  cardCol: { flex: 1, paddingVertical: 7 },

  card: {
    overflow: 'hidden',
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingVertical: 16, paddingStart: 16, paddingEnd: 14,
  },
  num: { fontSize: 15, fontWeight: '700', minWidth: 18, textAlign: 'center', lineHeight: 26 },
  body: { flex: 1, gap: 6 },
  title: { fontSize: 16, fontWeight: '600', lineHeight: 26, textAlign: 'left', writingDirection: 'rtl' },
  meta: { fontSize: 12.5, lineHeight: 18, textAlign: 'left', writingDirection: 'rtl' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingTop: 2 },
  linkTxt: { fontSize: 12.5, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4 },
  check: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginTop: -2,
  },
})
