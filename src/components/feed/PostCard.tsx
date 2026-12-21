import React, { memo, useMemo, useRef, useState } from 'react'
import { Dimensions, Image, Pressable, Share, StyleSheet, Text, View, type ImageSourcePropType, type ViewInstance } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { captureRef } from 'react-native-view-shot'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, typography as type } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { useIsSaved, useSavedTexts } from '@/store/savedTexts'
import { REACTIONS, reactionOf, useFeedReactions, type Reaction } from '@/store/feedReactions'
import type { Block, Post } from '@/feed/feed'
import { CoverBackdrop, GlassLayers, READING_COVER, useGlass } from '@/components/CoverPage'

const LOGO = require('../../../assets/logo-mark.png')
/** The page every post is from, as a Facebook page signs its posts. */
const PAGE_NAME = 'رفيق المسلم'
/** Past this many characters the post opens folded, with «عرض المزيد». */
const FOLD_AT = 420

type SharingModule = typeof import('expo-sharing')

/** expo-sharing on demand, as the ayah share card loads it: where it is missing, the text sheet instead. */
function loadSharing(): SharingModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as SharingModule
  } catch {
    return null
  }
}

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
 * One post, as a Facebook page's post: no card, laid straight on the page
 * with a rule between it and the next — the page's mark and name with its
 * tick, what the post is and when; the words; the sound to hear; the
 * reactions and shares; and «أعجبني» and «مشاركة». A long press on
 * «أعجبني» opens the reactions. «مشاركة» sends the post as a picture.
 */
export const PostCard = memo(function PostCard({ post, ago, playing, progress, onPlay }: Props) {
  const { colors, typography, radius, spacing } = useTokens()
  const glass = useGlass()
  const chosen = useGlass(colors.secondary)
  const saved = useIsSaved(post.save?.id ?? null)
  const addSaved = useSavedTexts((x) => x.add)
  const removeSaved = useSavedTexts((x) => x.remove)
  const toggleSave = () => {
    if (!post.save) return
    if (saved) removeSaved(post.save.id)
    else addSaved(post.save)
  }
  const shot = useRef<ViewInstance>(null)
  const [capturing, setCapturing] = useState(false)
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

  /**
   * The post as a picture: opened out in full, on the page's own ground —
   * the reading picture blurred under the fog, as the feed shows it —
   * captured, and handed to the share sheet. The text sheet where a picture cannot go.
   */
  const share = async () => {
    if (capturing) return
    const message = `${post.share}\n\n— ${PAGE_NAME}`
    setOpen(true)
    setCapturing(true)
    // A frame for the unfolded text and the solid ground to be drawn before the capture.
    await new Promise((res) => setTimeout(res, 120))
    let sent = false
    try {
      const uri = await captureRef(shot, { format: 'png', quality: 1 })
      setCapturing(false)
      const Sharing = loadSharing()
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'مشاركة البوست' })
        sent = true
      } else {
        sent = (await Share.share({ message })).action === Share.sharedAction
      }
    } catch {
      setCapturing(false)
      sent = (await Share.share({ message }).catch(() => null))?.action === Share.sharedAction
    }
    if (sent) markShared(post.id)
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
    <View style={s.post}>
      {/* What the share button captures: the whole post, down to its counts and icons. */}
      <View
        ref={shot}
        collapsable={false}
        style={capturing ? [s.shot, { backgroundColor: colors.bgFrom, paddingBottom: spacing.md }] : undefined}
      >
      {capturing ? <CoverBackdrop cover={READING_COVER} /> : null}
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
      </View>

      {/* ── the words: a plain post, its first line in bold ── */}
      {post.title ? (
        <Text style={[s.title, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, paddingHorizontal: spacing.md }]}>
          {post.title}
        </Text>
      ) : null}
      <View style={[s.body, { paddingHorizontal: spacing.md }]}>
        {shown.map((b, i) => (
          <BlockView key={i} block={b} postId={post.id} folded={!open && i === shown.length - 1} />
        ))}
        {!open ? (
          <Pressable onPress={() => setOpen(true)} hitSlop={8}>
            <Text style={[s.more, { color: colors.textSecondary, fontFamily: typography.arabicUIBold }]}>عرض المزيد</Text>
          </Pressable>
        ) : null}
      </View>

      {/* ── the picture, on the posts that carry one: the whole of it, the page's width ── */}
      {post.image ? <PostImage source={post.image} /> : null}

      {/* ── the sound ── */}
      {post.audio ? (
        <PressableScale onPress={() => onPlay(post)} scaleTo={0.98} haptic="Light">
          <View
            style={[
              s.audio,
              {
                marginHorizontal: spacing.md,
                backgroundColor: glass.fill,
                borderColor: glass.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <GlassLayers fill="transparent" shine={glass.shine} r={radius.md} />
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
                  { backgroundColor: glass.fill, borderColor: glass.border, marginStart: i ? -6 : 0, zIndex: 3 - i },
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

      {/* ── like, keep, share: icons only, as a row under the counts ── */}
      <View style={[s.actions, { marginHorizontal: spacing.md }]}>
        <PressableScale
          onPress={tapLike}
          onLongPress={() => setPicking((p) => !p)}
          style={s.action}
          scaleTo={0.85}
          haptic="Light"
          accessibilityLabel={myReaction ? myReaction.label : 'أعجبني — اضغط مطوّلًا للتفاعلات'}
        >
          <View style={s.actionInner}>
            {myReaction ? (
              <Text style={s.actionEmoji}>{myReaction.emoji}</Text>
            ) : (
              <Ionicons name="thumbs-up-outline" size={23} color={colors.textSecondary} />
            )}
          </View>
        </PressableScale>
        {/* Kept in «المفضلة», under the verses or the texts, when the post has something to keep. */}
        {post.save ? (
          <PressableScale
            onPress={toggleSave}
            style={s.action}
            scaleTo={0.85}
            haptic="Light"
            accessibilityLabel={saved ? 'شيله من المفضلة' : 'احفظه في المفضلة'}
          >
            <View style={s.actionInner}>
              <Ionicons name={saved ? 'heart' : 'heart-outline'} size={23} color={saved ? colors.secondary : colors.textSecondary} />
            </View>
          </PressableScale>
        ) : null}
        <PressableScale onPress={share} style={s.action} scaleTo={0.85} haptic="Light" accessibilityLabel="مشاركة">
          <View style={s.actionInner}>
            <Ionicons name="arrow-redo-outline" size={23} color={colors.textSecondary} />
          </View>
        </PressableScale>
      </View>
      </View>

      {/* ── the reactions, held open by a long press ── */}
      {picking ? (
        <View
          style={[
            s.picker,
            { backgroundColor: glass.fill, borderColor: glass.border, borderRadius: radius.full, start: spacing.md },
          ]}
        >
          <GlassLayers fill={alpha(colors.bgFrom, 0.55)} shine={glass.shine} r={radius.full} />
          {REACTIONS.map((r) => (
            <PressableScale key={r.key} onPress={() => pick(r.key)} scaleTo={1.25} haptic="Light" accessibilityLabel={r.label}>
              <View style={[s.pickItem, mine === r.key && { backgroundColor: chosen.fill, borderColor: chosen.border, borderWidth: 1 }]}>
                <Text style={s.pickEmoji}>{r.emoji}</Text>
              </View>
            </PressableScale>
          ))}
        </View>
      ) : null}

    </View>
  )
})

/** The tallest a post's picture stands, as a share of the page's width. */
const IMAGE_MAX_H = 0.36

/**
 * A post's picture across the phone's whole width, edge to edge. A wide one
 * shows whole; a taller one is held to `IMAGE_MAX_H` of the width and
 * filled from its middle, so the post stays short.
 */
function PostImage({ source }: { source: ImageSourcePropType }) {
  const { spacing } = useTokens()
  const size = Image.resolveAssetSource(source)
  const ratio = size?.width && size?.height ? size.width / size.height : 16 / 9
  const width = Dimensions.get('window').width
  const height = Math.min(width / ratio, width * IMAGE_MAX_H)
  return (
    <Image
      source={source}
      style={{ width, height, marginTop: spacing.md }}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
    />
  )
}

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
    case 'poll': return 0
    case 'quran': return b.text.length + 20
    case 'text': return b.text.length + (b.heading ? 20 : 0)
    case 'link': return 80
    case 'chips': return 30
  }
}

/**
 * A poll, as Facebook draws one: each option a glass row to tap. Once the
 * reader has voted, every row fills to its share, the right answer marked
 * and their own choice with it, and the note under the question appears.
 */
function PollView({ poll, postId }: { poll: Extract<Block, { type: 'poll' }>; postId: string }) {
  const { colors, typography, radius } = useTokens()
  const glass = useGlass()
  const chosenGlass = useGlass(colors.secondary)
  const mine = useFeedReactions((x) => x.votes?.[postId]?.i ?? null)
  const vote = useFeedReactions((x) => x.vote)
  const voted = mine != null
  const right = mine === poll.correct
  return (
    <View style={s.poll}>
      {poll.options.map((o, i) => {
        const isRight = i === poll.correct
        const isMine = i === mine
        const fill = isRight ? alpha(colors.success, 0.28) : isMine ? alpha(colors.error, 0.24) : alpha(colors.textPrimary, 0.08)
        return (
          <PressableScale
            key={i}
            onPress={voted ? undefined : () => vote(postId, i)}
            disabled={voted}
            scaleTo={0.97}
            haptic="Light"
            accessibilityLabel={voted ? `${o}: ${toArabicNum(poll.pct[i])}٪` : `اختار: ${o}`}
          >
            <View
              style={[
                s.option,
                {
                  borderRadius: radius.md,
                  backgroundColor: isMine && !voted ? chosenGlass.fill : glass.fill,
                  borderColor: voted && isRight ? colors.success : voted && isMine ? colors.error : glass.border,
                },
              ]}
            >
              {voted ? <View style={[s.optionFill, { width: `${poll.pct[i]}%`, backgroundColor: fill }]} /> : null}
              <View style={s.optionRow}>
                {voted ? (
                  <Ionicons
                    name={isRight ? 'checkmark-circle' : isMine ? 'close-circle' : 'ellipse-outline'}
                    size={18}
                    color={isRight ? colors.success : isMine ? colors.error : colors.textSecondary}
                  />
                ) : (
                  <View style={[s.radio, { borderColor: colors.borderControl }]} />
                )}
                <Text style={[s.optionText, { color: colors.textPrimary, fontFamily: isMine || (voted && isRight) ? typography.arabicUIBold : typography.arabicUI }]}>
                  {o}
                </Text>
                {voted ? (
                  <Text style={[s.optionPct, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
                    {toArabicNum(poll.pct[i])}٪
                  </Text>
                ) : null}
              </View>
            </View>
          </PressableScale>
        )
      })}
      <Text style={[s.pollMeta, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
        {voted
          ? `${right ? 'إجابتك صح ✓' : 'إجابتك غلط — الصح متعلّم بالأخضر'} · ${count(poll.voters + 1)} صوت`
          : `${count(poll.voters)} صوت · اختار إجابتك عشان تشوف النتيجة`}
      </Text>
      {voted && poll.explanation ? (
        <Text style={[s.prose, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}>{poll.explanation}</Text>
      ) : null}
    </View>
  )
}

/** A piece of the post, as words in a plain post: the ayah in the mushaf's face, the rest as text. */
function BlockView({ block, folded, postId }: { block: Block; folded: boolean; postId: string }) {
  const { colors, typography } = useTokens()
  switch (block.type) {
    case 'poll':
      return <PollView poll={block} postId={postId} />
    case 'quran':
      return (
        <Text style={[s.ayah, { color: colors.textPrimary, fontFamily: typography.arabicQuran }]}>
          ﴿{block.text}﴾
          <Text style={[s.ayahRef, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>{`  (${block.ref})`}</Text>
        </Text>
      )
    case 'text':
      return (
        <Text
          numberOfLines={folded ? 5 : undefined}
          style={[s.prose, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}
        >
          {block.heading ? (
            <Text style={{ fontFamily: typography.arabicUIBold }}>{`${block.heading}: `}</Text>
          ) : null}
          {block.text}
        </Text>
      )
    case 'link':
      return (
        <Text style={[s.prose, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}>
          <Text style={{ fontFamily: typography.arabicUIBold }}>{block.a}</Text>
          {' ⟵ '}{block.label}{' ⟶ '}
          <Text style={{ fontFamily: typography.arabicUIBold }}>{block.b}</Text>
        </Text>
      )
    case 'chips':
      return (
        <Text style={[s.prose, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
          {block.items.join(' · ')}
        </Text>
      )
  }
}

const s = StyleSheet.create({
  post: { paddingBottom: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5 },
  headText: { flex: 1, gap: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: type.body, textAlign: 'left', flexShrink: 1 },
  sub: { fontSize: type.caption, textAlign: 'left' },
  title: { marginTop: 10, fontSize: type.body + 1, textAlign: 'left' },
  body: { paddingTop: 12, gap: 10 },
  ayah: { fontSize: type.quranMin, lineHeight: type.quranMin * 2, textAlign: 'left' },
  ayahRef: { fontSize: type.caption, textAlign: 'center' },
  prose: { fontSize: type.ayahNumber + 0.5, lineHeight: (type.ayahNumber + 0.5) * type.lineHeightArabic, textAlign: 'left' },
  more: { fontSize: type.ayahNumber + 0.5, textAlign: 'left' },
  audio: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, padding: 10, marginTop: 12, overflow: 'hidden' },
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
    position: 'absolute', bottom: 52, overflow: 'hidden', flexDirection: 'row', gap: 4, padding: 6,
    borderWidth: StyleSheet.hairlineWidth, zIndex: 10,
  },
  pickItem: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  pickEmoji: { fontSize: type.title },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 2 },
  action: { flex: 1 },
  actionInner: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  shot: { overflow: 'hidden' },
  poll: { gap: 8 },
  option: { borderWidth: 1, overflow: 'hidden', minHeight: 46, justifyContent: 'center' },
  optionFill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5 },
  optionText: { flex: 1, fontSize: type.ayahNumber + 0.5, textAlign: 'left' },
  optionPct: { fontSize: type.ayahNumber },
  pollMeta: { fontSize: type.caption, textAlign: 'left' },
  actionEmoji: { fontSize: type.subtitle + 2 },
})
