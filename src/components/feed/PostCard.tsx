import React, { memo, useMemo, useState } from 'react'
import { Image, Pressable, Share, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, typography as type } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { PageFrame } from '@/components/MushafOrnaments'
import { showAlert, type AlertButton } from '@/components/AppAlert'
import { useIsSaved, useSavedTexts } from '@/store/savedTexts'
import { REACTIONS, reactionOf, useFeedReactions, type Reaction } from '@/store/feedReactions'
import type { Block, Post } from '@/feed/feed'

const LOGO = require('../../../assets/logo-mark.png')
/** The page every post is from, as a Facebook page signs its posts. */
const PAGE_NAME = 'رفيق المسلم'
/** Past this many characters the post opens folded, with «عرض المزيد». */
const FOLD_AT = 420

const toArabicNum = (n: number | string) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** «١٫٢ ألف» past a thousand, as Facebook rounds its counts. */
function count(n: number): string {
  if (n < 1000) return toArabicNum(n)
  const k = (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '')
  return `${toArabicNum(k).replace('.', '٫')} ألف`
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/**
 * The counts a post opens with, the same each time it is drawn: seeded by
 * the post, so a reload does not reshuffle them. The reader's own reaction
 * and shares are added on top.
 */
function baseCounts(id: string) {
  const h = hash(id)
  let likes = 90 + (h % 2300)
  if (h % 5 === 0) likes *= 3
  const shares = Math.max(3, Math.round(likes * (0.03 + ((h >>> 9) % 9) / 100)))
  const order: Reaction[][] = [['like', 'love'], ['love', 'like'], ['like', 'love', 'ameen'], ['like', 'ameen']]
  return { likes, shares, top: order[(h >>> 4) % order.length] }
}

interface Props {
  post: Post
  /** «منذ ساعة»: how long ago it went up, set by its place in the feed. */
  ago: string
  /** Whether this post's sound is the one playing, and how far through. */
  playing: boolean
  progress: number
  onPlay: (post: Post) => void
}

/**
 * One post, as a Facebook page's post: the page's mark and name with its
 * tick, what the post is and when; the picture and the words; the sound to
 * hear; the reactions and shares; and «أعجبني» and «مشاركة» under a rule.
 * A long press on «أعجبني» opens the reactions, as it does there.
 */
export const PostCard = memo(function PostCard({ post, ago, playing, progress, onPlay }: Props) {
  const { colors, typography, radius, spacing } = useTokens()
  const router = useRouter()
  const saved = useIsSaved(post.save?.id ?? null)
  const addSaved = useSavedTexts((s) => s.add)
  const removeSaved = useSavedTexts((s) => s.remove)
  const mine = useFeedReactions((s) => s.mine[post.id]?.r ?? null)
  const sharedByMe = useFeedReactions((s) => s.shared[post.id]?.n ?? 0)
  const react = useFeedReactions((s) => s.react)
  const markShared = useFeedReactions((s) => s.share)
  const [picking, setPicking] = useState(false)

  const base = useMemo(() => baseCounts(post.id), [post.id])
  const likes = base.likes + (mine ? 1 : 0)
  const shares = base.shares + sharedByMe
  const top = mine && !base.top.includes(mine) ? [mine, ...base.top].slice(0, 3) : base.top

  const total = post.blocks.reduce((n, b) => n + blockLength(b), 0)
  const [open, setOpen] = useState(total <= FOLD_AT)
  let shown = post.blocks
  if (!open) {
    let used = 0
    shown = []
    for (const b of post.blocks) {
      if (shown.length && used + blockLength(b) > FOLD_AT) break
      shown.push(b)
      used += blockLength(b)
    }
  }

  const share = () => {
    Share.share({ message: `${post.share}\n\n— ${PAGE_NAME}` })
      .then((r) => { if (r.action === Share.sharedAction) markShared(post.id) })
      .catch(() => {})
  }

  const menu = () => {
    const buttons: AlertButton[] = []
    if (post.save) {
      buttons.push({
        text: saved ? 'شيله من المفضلة' : 'احفظه في المفضلة',
        onPress: () => (saved ? removeSaved(post.save!.id) : addSaved(post.save!)),
      })
    }
    if (post.route) buttons.push({ text: 'افتحه في مكانه', onPress: () => router.push(post.route as never) })
    buttons.push({ text: 'إلغاء', style: 'cancel' })
    showAlert(post.title ?? post.author, post.where, buttons)
  }

  const tapLike = () => {
    setPicking(false)
    react(post.id, mine ? null : 'like')
  }
  const pick = (r: Reaction) => {
    setPicking(false)
    react(post.id, mine === r ? null : r)
  }

  const myReaction = mine ? reactionOf(mine) : null

  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: colors.surfaceSolid,
          borderColor: colors.border,
          borderRadius: radius.lg,
          marginHorizontal: spacing.md,
        },
      ]}
    >
      {/* ── the page, what this is, and when ── */}
      <View style={[s.head, { paddingHorizontal: spacing.md, paddingTop: spacing.md }]}>
        <Image source={LOGO} style={[s.avatar, { borderColor: colors.borderControl }]} />
        <View style={s.headText}>
          <View style={s.nameRow}>
            <Text numberOfLines={1} style={[s.name, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
              {PAGE_NAME}
            </Text>
            <Ionicons name="checkmark-circle" size={15} color={colors.secondary} />
          </View>
          <Text numberOfLines={1} style={[s.sub, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
            {post.author} · {ago}
          </Text>
        </View>
        <PressableScale onPress={menu} scaleTo={0.85} accessibilityLabel="خيارات البوست">
          <View style={s.dots}>
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
          </View>
        </PressableScale>
      </View>

      {/* ── the picture, with the title over it ── */}
      {post.image ? (
        <Pressable onPress={post.route ? () => router.push(post.route as never) : undefined} style={[s.media, { marginTop: spacing.md }]}>
          <Image source={post.image} style={StyleSheet.absoluteFill} resizeMode="cover" />
          {post.title ? (
            <>
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={StyleSheet.absoluteFill} />
              <Text
                numberOfLines={2}
                style={[s.mediaTitle, { fontFamily: typography.arabicUIBold, paddingHorizontal: spacing.md }]}
              >
                {post.title}
              </Text>
            </>
          ) : null}
        </Pressable>
      ) : post.title ? (
        <Text style={[s.title, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, paddingHorizontal: spacing.md }]}>
          {post.title}
        </Text>
      ) : null}

      {/* ── the words ── */}
      <View style={[s.body, { paddingHorizontal: spacing.md }]}>
        {shown.map((b, i) => (
          <BlockView key={i} block={b} folded={!open && i === shown.length - 1} />
        ))}
        {!open ? (
          <Pressable onPress={() => setOpen(true)} hitSlop={8}>
            <Text style={[s.more, { color: colors.textSecondary, fontFamily: typography.arabicUIBold }]}>عرض المزيد</Text>
          </Pressable>
        ) : null}
      </View>

      {/* ── the sound ── */}
      {post.audio ? (
        <PressableScale onPress={() => onPlay(post)} scaleTo={0.98} haptic="Light">
          <View
            style={[
              s.audio,
              {
                marginHorizontal: spacing.md,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={[s.play, { borderColor: colors.borderControl, backgroundColor: alpha(colors.secondary, 0.16) }]}>
              <Ionicons name={playing ? 'pause' : 'play'} size={18} color={colors.secondary} style={playing ? undefined : s.playNudge} />
            </View>
            <View style={s.audioText}>
              <Text numberOfLines={1} style={[s.audioLabel, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
                {post.audio.label}
              </Text>
              {post.audio.sub ? (
                <Text numberOfLines={1} style={[s.audioSub, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
                  {playing ? 'بيشتغل دلوقتي…' : post.audio.sub}
                </Text>
              ) : null}
            </View>
            <Wave seed={post.id} progress={playing ? progress : 0} on={colors.secondary} off={colors.borderStrong} />
          </View>
        </PressableScale>
      ) : null}

      {/* ── reactions and shares ── */}
      <View style={[s.stats, { paddingHorizontal: spacing.md }]}>
        <View style={s.statsStart}>
          <View style={s.bubbles}>
            {top.map((r, i) => (
              <View
                key={r}
                style={[
                  s.bubble,
                  { backgroundColor: colors.surfaceSolid, borderColor: colors.surfaceSolid, marginStart: i ? -6 : 0, zIndex: 3 - i },
                ]}
              >
                <Text style={s.bubbleEmoji}>{reactionOf(r).emoji}</Text>
              </View>
            ))}
          </View>
          <Text style={[s.statText, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
            {mine ? `انت و${count(likes - 1)} غيرك` : `${count(likes)} إعجاب`}
          </Text>
        </View>
        <Text style={[s.statText, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
          {count(shares)} مشاركة
        </Text>
      </View>

      {/* ── the reactions, held open by a long press ── */}
      {picking ? (
        <View
          style={[
            s.picker,
            { backgroundColor: colors.surfaceSolid, borderColor: colors.border, borderRadius: radius.full, start: spacing.md },
          ]}
        >
          {REACTIONS.map((r) => (
            <PressableScale key={r.key} onPress={() => pick(r.key)} scaleTo={1.25} haptic="Light" accessibilityLabel={r.label}>
              <View style={[s.pickItem, mine === r.key && { backgroundColor: alpha(colors.secondary, 0.16) }]}>
                <Text style={s.pickEmoji}>{r.emoji}</Text>
              </View>
            </PressableScale>
          ))}
        </View>
      ) : null}

      {/* ── like and share ── */}
      <View style={[s.actions, { borderTopColor: colors.border, marginHorizontal: spacing.md }]}>
        <PressableScale
          onPress={tapLike}
          onLongPress={() => setPicking((p) => !p)}
          style={s.action}
          scaleTo={0.92}
          haptic="Light"
          accessibilityLabel="أعجبني — اضغط مطوّلًا للتفاعلات"
        >
          <View style={s.actionInner}>
            {myReaction ? (
              <Text style={s.actionEmoji}>{myReaction.emoji}</Text>
            ) : (
              <Ionicons name="thumbs-up-outline" size={19} color={colors.textSecondary} />
            )}
            <Text
              style={[
                s.actionLabel,
                { color: myReaction ? colors.secondary : colors.textSecondary, fontFamily: typography.arabicUIBold },
              ]}
            >
              {myReaction ? myReaction.label : 'أعجبني'}
            </Text>
          </View>
        </PressableScale>
        <PressableScale onPress={share} style={s.action} scaleTo={0.92} haptic="Light">
          <View style={s.actionInner}>
            <Ionicons name="arrow-redo-outline" size={19} color={colors.textSecondary} />
            <Text style={[s.actionLabel, { color: colors.textSecondary, fontFamily: typography.arabicUIBold }]}>مشاركة</Text>
          </View>
        </PressableScale>
      </View>
    </View>
  )
})

/** A recording's outline, drawn from the post so it is the same each time; filled as it plays. */
function Wave({ seed, progress, on, off }: { seed: string; progress: number; on: string; off: string }) {
  const bars = useMemo(() => {
    let h = hash(seed)
    return Array.from({ length: 22 }, () => {
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
      return 5 + (h % 18)
    })
  }, [seed])
  const lit = Math.round(progress * bars.length)
  return (
    <View style={s.wave}>
      {bars.map((b, i) => (
        <View key={i} style={[s.waveBar, { height: b, backgroundColor: i < lit ? on : off }]} />
      ))}
    </View>
  )
}

function blockLength(b: Block): number {
  switch (b.type) {
    case 'quran': return b.text.length + 20
    case 'text': return b.text.length + (b.heading ? 20 : 0)
    case 'link': return 80
    case 'chips': return 30
  }
}

function BlockView({ block, folded }: { block: Block; folded: boolean }) {
  const { colors, typography, radius } = useTokens()
  switch (block.type) {
    case 'quran':
      // The mushaf's own paper and face, framed the way its pages are.
      return (
        <View style={[s.paper, { backgroundColor: colors.quranPaper, borderColor: colors.quranPaperBorder, borderRadius: radius.md }]}>
          <PageFrame inset={4} />
          <Text style={[s.ayah, { color: colors.quranText, fontFamily: typography.arabicQuran }]}>
            ﴿{block.text}﴾
          </Text>
          <Text style={[s.ayahRef, { color: colors.quranOrnament, fontFamily: typography.arabicUI }]}>{block.ref}</Text>
        </View>
      )
    case 'text':
      return (
        <View>
          {block.heading ? (
            <Text style={[s.heading, { color: colors.secondary, fontFamily: typography.arabicUIBold }]}>{block.heading}</Text>
          ) : null}
          <Text
            numberOfLines={folded ? 5 : undefined}
            style={[s.prose, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}
          >
            {block.text}
          </Text>
        </View>
      )
    case 'link':
      return (
        <View style={[s.link, { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface }]}>
          <Text numberOfLines={2} style={[s.linkName, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>{block.a}</Text>
          <View style={s.linkMid}>
            <View style={[s.linkLine, { backgroundColor: colors.secondary }]} />
            <Text numberOfLines={2} style={[s.linkLabel, { color: colors.secondary, fontFamily: typography.arabicUIBold }]}>{block.label}</Text>
            <View style={[s.linkLine, { backgroundColor: colors.secondary }]} />
          </View>
          <Text numberOfLines={2} style={[s.linkName, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>{block.b}</Text>
        </View>
      )
    case 'chips':
      return (
        <View style={s.chips}>
          {block.items.map((c) => (
            <View key={c} style={[s.chip, { borderColor: colors.border, borderRadius: radius.full, backgroundColor: colors.surface }]}>
              <Text style={[s.chipText, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>{c}</Text>
            </View>
          ))}
        </View>
      )
  }
}

const s = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5 },
  headText: { flex: 1, gap: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: type.body, textAlign: 'left', flexShrink: 1 },
  sub: { fontSize: type.caption, textAlign: 'left' },
  dots: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  media: { height: 190, justifyContent: 'flex-end', overflow: 'hidden' },
  mediaTitle: { color: '#FFFFFF', fontSize: type.subtitle, paddingBottom: 12, textAlign: 'left' },
  title: { marginTop: 10, fontSize: type.subtitle, textAlign: 'left' },
  body: { paddingTop: 12, gap: 10 },
  paper: { borderWidth: 1, paddingVertical: 18, paddingHorizontal: 18, gap: 6, overflow: 'hidden' },
  ayah: { fontSize: type.quranMin + 4, lineHeight: (type.quranMin + 4) * 2, textAlign: 'center' },
  ayahRef: { fontSize: type.caption, textAlign: 'center' },
  heading: { fontSize: type.ayahNumber, marginBottom: 3, textAlign: 'left' },
  prose: { fontSize: type.body, lineHeight: type.body * type.lineHeightArabic, textAlign: 'left' },
  more: { fontSize: type.body, textAlign: 'left' },
  link: { borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  linkName: { fontSize: type.body, flex: 1, textAlign: 'center' },
  linkMid: { flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkLine: { flex: 1, height: 2, borderRadius: 1, minWidth: 8 },
  linkLabel: { fontSize: type.caption, textAlign: 'center', flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 5 },
  chipText: { fontSize: type.caption },
  audio: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, padding: 10, marginTop: 12 },
  play: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // The triangle sits a little to its point's side to look centred; in RTL the icon is not mirrored.
  playNudge: { marginLeft: 3 },
  audioText: { flex: 1, gap: 2 },
  audioLabel: { fontSize: type.ayahNumber, textAlign: 'left' },
  audioSub: { fontSize: type.caption, textAlign: 'left' },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 26 },
  waveBar: { width: 2.5, borderRadius: 1.5 },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 8 },
  statsStart: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bubbles: { flexDirection: 'row' },
  bubble: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bubbleEmoji: { fontSize: type.caption - 1 },
  statText: { fontSize: type.caption },
  picker: {
    position: 'absolute', bottom: 50, flexDirection: 'row', gap: 4, padding: 6,
    borderWidth: StyleSheet.hairlineWidth, elevation: 6, zIndex: 10,
  },
  pickItem: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  pickEmoji: { fontSize: type.title },
  actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  action: { flex: 1 },
  actionInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11 },
  actionEmoji: { fontSize: type.subtitle },
  actionLabel: { fontSize: type.ayahNumber },
})
