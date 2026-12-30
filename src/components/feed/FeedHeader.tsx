import React from 'react'
import { Image, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotFace } from '@/components/chat/Bot'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { usePlayer } from '@/contexts/PlayerContext'
import { normalizeAr } from '@/data'
import { KINDS, kindInfo, type PostKind } from '@/feed/feed'
import { useTokens } from '@/theme/ThemeProvider'

const LOGO = require('../../../assets/logo-mark.png')
/** The mark, the search and the bot all stand this tall: a thumb's reach. */
const SIZE = 44

/** What each kind holds, said under its name, and the other words a reader may look for it by. */
const ABOUT: Record<PostKind, { about: string; words: string }> = {
  seerah: { about: 'مواقف من حياة النبي ﷺ', words: 'سيرة نبوية الرسول محمد غزوات هجرة قصص قصة' },
  prophets: { about: 'حكايات الأنبياء والعبرة منها', words: 'قصة نبي موسى يوسف إبراهيم نوح عيسى' },
  sahaba: { about: 'قصص الصحابة ومواقفهم', words: 'قصة صحابي أبو بكر عمر عثمان علي' },
  sahabaMap: { about: 'مين يقرب لمين من الصحابة', words: 'قرابة نسب صلة' },
  hadith: { about: 'من الأربعين النووية', words: 'أحاديث نووي' },
  tafsir: { about: 'آية ومعناها ببساطة', words: 'قرآن آيات معنى ميسر' },
  tadabbur: { about: 'آيات لحالك وأدعية القرآن', words: 'قرآن آيات تأمل' },
  listen: { about: 'آيات بصوت قارئك، من اللي محمّله', words: 'قرآن صوت تلاوة شيخ استماع' },
  surah: { about: 'السور اللي حمّلتها على تليفونك', words: 'قرآن صوت تحميلات سور استماع' },
  memorize: { about: 'السور وتقسيمها للحفظ', words: 'قرآن احفظ' },
  tajweed: { about: 'أحكام التلاوة بأمثلة', words: 'قرآن أحكام تلاوة' },
  names: { about: 'اسم من الأسماء الحسنى ومعناه', words: 'أسماء الله الحسنى' },
  dhikr: { about: 'ذكر أو دعاء وفضله', words: 'أذكار أدعية' },
  sunnah: { about: 'سنة تطبّقها النهارده', words: 'سنن السنة' },
  books: { about: 'مقاطع من كتب التزكية', words: 'كتاب قراءة' },
  poll: { about: 'أسئلة «سلّم العلم»، جاوب وشوف النتيجة', words: 'سؤال أسئلة رأي مسابقة' },
  note: { about: 'خواطر ومعلومات متنوعة', words: 'منشورات بوست خواطر فوائد' },
}
/** Stories first, as they are what is looked for most; `ABOUT` is written in the order shown. */
const ORDER = Object.keys(ABOUT) as PostKind[]

/** The kinds a search finds: every word typed is somewhere in the name, the line under it, or its other words. */
export function findKinds(query: string): PostKind[] {
  const typed = normalizeAr(query).split(/\s+/).filter(Boolean)
  return ORDER.filter((kind) => {
    const text = normalizeAr(`${kindInfo(kind).label} ${ABOUT[kind].about} ${ABOUT[kind].words}`)
    return typed.every((w) => text.includes(w))
  })
}

/**
 * The feed's bar, held at the top while the posts scroll: the app's mark,
 * which goes to the home page, the search, and the bot at the end side (the left, in RTL). The search names
 * the kind being shown, with a ✕ that brings every kind back.
 */
export function FeedHeader({ only, open, query, onOpen, onClose, onQuery, onPick, onLeave }: {
  only: PostKind | null
  open: boolean
  query: string
  onOpen: () => void
  onClose: () => void
  onQuery: (q: string) => void
  onPick: (kind: PostKind | null) => void
  /** Before the chat or the home page takes this one's place. */
  onLeave: () => void
}) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const field = {
    borderRadius: radius.full, borderColor: colors.borderControl, backgroundColor: colors.surface,
  }
  const words = { color: colors.textPrimary, fontFamily: typography.arabicUI, fontSize: typography.body }

  return (
    <View style={[s.bar, { gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomColor: colors.border }]}>
      <PressableScale onPress={() => { onLeave(); router.dismissTo('/') }} scaleTo={0.9} accessibilityLabel="رفيق المسلم، الصفحة الرئيسية">
        <Image source={LOGO} style={[s.round, { borderRadius: radius.full, borderColor: colors.borderControl }]} />
      </PressableScale>

      <View style={[s.field, field]}>
        {open ? (
          <View style={[s.inside, { gap: spacing.sm, paddingHorizontal: spacing.md }]}>
            <Icon name="search" size={18} color={colors.textSecondary} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={onQuery}
              placeholder="السيرة، القصص، حديث…"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="ابحث عن نوع بوستات"
              returnKeyType="search"
              onSubmitEditing={() => {
                const [first] = findKinds(query)
                if (query.trim() && first) onPick(first)
              }}
              // Right for the same reason as `SearchField`: the RTL flag is not set on a first run.
              textAlign="right"
              underlineColorAndroid="transparent"
              style={[s.input, words, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            />
          </View>
        ) : (
          <PressableScale
            onPress={onOpen}
            scaleTo={0.98}
            style={s.grow}
            accessibilityLabel={only ? `بتشوف بوستات ${kindInfo(only).label} بس، اضغط لتغيير النوع` : 'ابحث عن نوع بوستات'}
          >
            <View style={[s.inside, { gap: spacing.sm, paddingHorizontal: spacing.md }]}>
              <Icon name="search" size={18} color={colors.textSecondary} />
              <Text numberOfLines={1} style={[s.label, words, only ? { fontFamily: typography.arabicUIBold } : { color: colors.textSecondary }]}>
                {only ? kindInfo(only).label : 'ابحث في البوستات'}
              </Text>
            </View>
          </PressableScale>
        )}
        {open || only ? (
          <PressableScale
            onPress={() => { if (!open) onPick(null); else if (query) onQuery(''); else onClose() }}
            scaleTo={0.85}
            accessibilityLabel={!open ? 'اعرض كل البوستات' : query ? 'امسح البحث' : 'اقفل البحث'}
          >
            <View style={s.clear}><Icon name="x" size={18} color={colors.textPrimary} /></View>
          </PressableScale>
        ) : null}
      </View>

      <PressableScale onPress={() => { onLeave(); router.push('/chat' as never) }} scaleTo={0.9} accessibilityLabel="اسأل رفيقك">
        <View style={[s.round, s.center, { borderRadius: radius.full, borderColor: colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
          <BotFace size={SIZE - 4} />
        </View>
      </PressableScale>
    </View>
  )
}

/** The kinds of post to choose from, narrowed by what is typed in the bar. */
export function KindPicker({ only, query, onPick }: {
  only: PostKind | null
  query: string
  onPick: (kind: PostKind | null) => void
}) {
  const { colors, spacing, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const playing = usePlayer().current != null
  const found = findKinds(query)
  return (
    <ScrollView
      style={StyleSheet.absoluteFill}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: insets.bottom + (playing ? 130 : spacing.lg) }}
      // One tap picks, with the keyboard up.
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.subtitle, textAlign: 'left', marginBottom: spacing.sm }}>
        عايز تشوف إيه؟
      </Text>
      {query.trim() ? null : (
        <Choice art={LOGO} label="كل البوستات" about="من كل الأنواع مع بعض" on={only === null} onPress={() => onPick(null)} />
      )}
      {found.map((kind) => (
        <Choice
          key={kind}
          art={kindInfo(kind).art}
          label={kindInfo(kind).label}
          about={ABOUT[kind].about}
          on={only === kind}
          onPress={() => onPick(kind)}
        />
      ))}
      {found.length ? null : (
        <Text style={{ color: colors.textSecondary, fontFamily: typography.arabicUI, fontSize: typography.body, textAlign: 'center', marginTop: spacing.lg }}>
          مفيش نوع بالاسم ده. جرّب «السيرة» أو «قصص» أو «حديث».
        </Text>
      )}
    </ScrollView>
  )
}

function Choice({ art, label, about, on, onPress }: {
  art: (typeof KINDS)[number]['art']
  label: string
  about: string
  on: boolean
  onPress: () => void
}) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityLabel={`${label}، ${about}`} accessibilityState={{ selected: on }}>
      <View style={[s.choice, { gap: spacing.md, paddingVertical: spacing.sm, borderBottomColor: colors.border }]}>
        <Image source={art} resizeMode="cover" style={[s.round, { borderRadius: radius.full, borderColor: colors.borderControl }]} />
        <View style={s.grow}>
          <Text numberOfLines={1} style={{ color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.body, textAlign: 'left' }}>
            {label}
          </Text>
          <Text numberOfLines={1} style={{ color: colors.textSecondary, fontFamily: typography.arabicUI, fontSize: typography.ayahNumber, textAlign: 'left' }}>
            {about}
          </Text>
        </View>
        {on ? <Icon name="check" size={20} color={colors.textPrimary} /> : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  round: { width: SIZE, height: SIZE, borderWidth: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, height: SIZE, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  inside: { flex: 1, minHeight: SIZE - 2, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, paddingVertical: 0, writingDirection: 'rtl' },
  label: { flex: 1, textAlign: 'left' },
  clear: { width: SIZE, height: SIZE - 2, alignItems: 'center', justifyContent: 'center' },
  choice: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
})
