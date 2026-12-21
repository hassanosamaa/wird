import React, { memo, useState } from 'react'
import { Image, Share, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, typography as type } from '@/theme/tokens'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useIsSaved, useSavedTexts } from '@/store/savedTexts'
import { kindInfo, type Block, type Post } from '@/feed/feed'

/** Past this many characters the post opens folded, with «عرض المزيد». */
const FOLD_AT = 420

interface Props {
  post: Post
  /** Whether this post's clip is the one playing. */
  clipPlaying: boolean
  /** Whether the post's surah is the track in the player bar, and playing. */
  trackPlaying: boolean
  onPlay: (post: Post) => void
}

/**
 * One post in the feed, laid out as a Facebook post: who it is from at the
 * top, the picture, the words, and a row of actions under a rule — keep it,
 * share it, open where it came from.
 */
export const PostCard = memo(function PostCard({ post, clipPlaying, trackPlaying, onPlay }: Props) {
  const { colors, typography, radius, spacing } = useTokens()
  const router = useRouter()
  const info = kindInfo(post.kind)
  const saved = useIsSaved(post.save?.id ?? null)
  const add = useSavedTexts((s) => s.add)
  const remove = useSavedTexts((s) => s.remove)

  const total = post.blocks.reduce((n, b) => n + blockLength(b), 0)
  const [open, setOpen] = useState(total <= FOLD_AT)

  // Folded: the blocks that fit in the budget, the first one always.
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

  const toggleSave = () => {
    if (!post.save) return
    if (saved) remove(post.save.id)
    else add(post.save)
  }

  const playing = post.audio?.type === 'clip' ? clipPlaying : trackPlaying

  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: colors.surfaceSolid,
          borderColor: colors.border,
          borderRadius: radius.card,
          marginHorizontal: spacing.md,
        },
      ]}
    >
      {/* ── who it is from ── */}
      <View style={[s.head, { paddingHorizontal: spacing.md, paddingTop: spacing.md }]}>
        <Image source={info.art} style={[s.avatar, { borderColor: colors.borderControl }]} />
        <View style={s.headText}>
          <Text numberOfLines={1} style={[s.author, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
            {post.author}
          </Text>
          <View style={s.whereRow}>
            <Icon name={info.icon} size={12} color={colors.textSecondary} />
            <Text numberOfLines={1} style={[s.where, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
              {post.where} · النهارده
            </Text>
          </View>
        </View>
      </View>

      {/* ── the title, over the picture when there is one ── */}
      {post.image ? (
        <View style={[s.media, { marginTop: spacing.md }]}>
          <Image source={post.image} style={StyleSheet.absoluteFill} resizeMode="cover" />
          {post.title ? (
            <>
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.72)']}
                style={StyleSheet.absoluteFill}
              />
              <Text
                numberOfLines={2}
                style={[s.mediaTitle, { fontFamily: typography.arabicUIBold, fontSize: typography.title, paddingHorizontal: spacing.md }]}
              >
                {post.title}
              </Text>
            </>
          ) : null}
        </View>
      ) : post.title ? (
        <Text style={[s.title, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.subtitle, paddingHorizontal: spacing.md }]}>
          {post.title}
        </Text>
      ) : null}

      {/* ── the words ── */}
      <View style={[s.body, { paddingHorizontal: spacing.md, gap: spacing.sm + 2 }]}>
        {shown.map((b, i) => (
          <BlockView key={i} block={b} folded={!open && i === shown.length - 1} />
        ))}
        {!open ? (
          <PressableScale onPress={() => setOpen(true)} scaleTo={0.97}>
            <Text style={[s.more, { color: colors.textSecondary, fontFamily: typography.arabicUIBold }]}>
              عرض المزيد
            </Text>
          </PressableScale>
        ) : null}
      </View>

      {/* ── something to hear ── */}
      {post.audio ? (
        <PressableScale onPress={() => onPlay(post)} scaleTo={0.97} haptic="Light">
          <View
            style={[
              s.listen,
              {
                marginHorizontal: spacing.md,
                borderColor: colors.borderControl,
                borderRadius: radius.full,
                backgroundColor: playing ? alpha(colors.primary, 0.14) : 'transparent',
              },
            ]}
          >
            <View style={[s.listenDisc, { borderColor: colors.primary }]}>
              <Icon name={playing ? 'pause' : 'play'} size={16} color={colors.primary} />
            </View>
            <Text numberOfLines={1} style={[s.listenLabel, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
              {playing ? 'بيشتغل الآن…' : post.audio.label}
            </Text>
            <Icon name="headphones" size={18} color={colors.textSecondary} />
          </View>
        </PressableScale>
      ) : null}

      {/* ── keep, share, open ── */}
      <View style={[s.actions, { borderTopColor: colors.border, marginTop: spacing.md }]}>
        {post.save ? (
          <Action
            icon="favorite"
            label={saved ? 'في المفضلة' : 'حفظ'}
            tint={saved ? colors.primary : colors.textSecondary}
            onPress={toggleSave}
          />
        ) : null}
        <Action
          icon="share"
          label="مشاركة"
          tint={colors.textSecondary}
          onPress={() => { Share.share({ message: `${post.share}\n\n— رفيق المسلم` }).catch(() => {}) }}
        />
        {post.route ? (
          <Action
            icon="arrowLeft"
            label="افتح"
            tint={colors.textSecondary}
            onPress={() => router.push(post.route as never)}
          />
        ) : null}
      </View>
    </View>
  )
})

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
      return (
        <View style={[s.paper, { backgroundColor: colors.quranPaper, borderColor: colors.quranPaperBorder, borderRadius: radius.md }]}>
          <Text style={[s.ayah, { color: colors.quranText, fontFamily: typography.arabicQuran }]}>{block.text}</Text>
          <Text style={[s.ayahRef, { color: colors.quranOrnament, fontFamily: typography.arabicUI }]}>﴿{block.ref}﴾</Text>
        </View>
      )
    case 'text':
      return (
        <View>
          {block.heading ? (
            <Text style={[s.heading, { color: colors.primary, fontFamily: typography.arabicUIBold }]}>{block.heading}</Text>
          ) : null}
          <Text
            numberOfLines={folded ? 5 : undefined}
            style={[s.prose, { color: colors.textPrimary, fontFamily: typography.arabicUI, fontSize: typography.body }]}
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
            <View style={[s.linkLine, { backgroundColor: colors.primary }]} />
            <Text numberOfLines={2} style={[s.linkLabel, { color: colors.primary, fontFamily: typography.arabicUIBold }]}>{block.label}</Text>
            <View style={[s.linkLine, { backgroundColor: colors.primary }]} />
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

function Action({ icon, label, tint, onPress }: { icon: IconName; label: string; tint: string; onPress: () => void }) {
  const { typography } = useTokens()
  return (
    <PressableScale onPress={onPress} style={s.action} scaleTo={0.92} haptic="Light">
      <View style={s.actionInner}>
        <Icon name={icon} size={18} color={tint} />
        <Text style={[s.actionLabel, { color: tint, fontFamily: typography.arabicUIBold }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5 },
  headText: { flex: 1, gap: 2 },
  author: { fontSize: type.body, textAlign: 'left' },
  whereRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  where: { fontSize: type.caption, flexShrink: 1, textAlign: 'left' },
  media: { height: 190, justifyContent: 'flex-end', overflow: 'hidden' },
  mediaTitle: { color: '#FFFFFF', paddingBottom: 12, textAlign: 'left' },
  title: { marginTop: 10, textAlign: 'left' },
  body: { paddingTop: 12 },
  paper: { borderWidth: 1, paddingVertical: 14, paddingHorizontal: 14, gap: 6 },
  ayah: { fontSize: type.quranMin + 4, lineHeight: (type.quranMin + 4) * 2, textAlign: 'center' },
  ayahRef: { fontSize: type.caption, textAlign: 'center' },
  heading: { fontSize: type.ayahNumber, marginBottom: 3, textAlign: 'left' },
  prose: { lineHeight: 28, textAlign: 'left' },
  more: { fontSize: type.body, textAlign: 'left' },
  link: { borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  linkName: { fontSize: type.body, flex: 1, textAlign: 'center' },
  linkMid: { flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkLine: { flex: 1, height: 2, borderRadius: 1, minWidth: 8 },
  linkLabel: { fontSize: type.caption, textAlign: 'center', flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 5 },
  chipText: { fontSize: type.caption },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 10, marginTop: 12 },
  listenDisc: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  listenLabel: { flex: 1, fontSize: type.body, textAlign: 'left' },
  actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  action: { flex: 1 },
  actionInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11 },
  actionLabel: { fontSize: type.ayahNumber },
})
