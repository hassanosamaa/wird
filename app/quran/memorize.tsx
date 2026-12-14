import React, { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SURAH_NAMES } from '@/api'
import AYAH_COUNTS from '@/data/ayahCounts.json'
import { useMemorize } from '@/store/memorize'
import { PressableScale } from '@/components/PressableScale'
import { showAlert } from '@/components/AppAlert'
import { SectionMindMap } from '@/components/SectionMindMap'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage } from '@/components/Playlist'
import {
  Screen, ScreenHeader, HeaderAction, EmptyState, useFogPalette,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { MEMORIZE_COVER, planTree, toArabicNum, type MemSection } from '@/memorizeMap'

/**
 * The surah being memorized, as a mind map and nothing else.
 *
 * Laid out like the downloads page: the «حفظ» picture across the top with the
 * surah's name over it, back and the two actions floating above. Under it,
 * the surah's thematic sections from `quran_memorization_sections.json`. A
 * section opens the mushaf on its first ayah; its «مرتبط» chip opens the
 * thematic links of `related_map.json` (`/quran/related`).
 */
export default function MemorizeScreen() {
  const { ON_FOG } = useFogPalette()
  const router = useRouter()
  const { colors } = useTokens()
  const insets = useSafeAreaInsets()
  const plan = useMemorize((s) => s.plan)
  const memorized = useMemorize((s) => s.memorized)
  const toggleSection = useMemorize((s) => s.toggleSection)
  const setSections = useMemorize((s) => s.setSections)

  // No day's share any more: every section shows the same, so the range is empty.
  const tree = useMemo(() => (plan ? planTree(plan, 0, 0) : []), [plan])
  const ids = tree.flatMap((b) => b.nodes.map((n) => n.section.id))
  const doneCount = ids.filter((id) => memorized[id]).length

  /** Marking the whole surah is one tap; taking it all back asks first. */
  const toggleAll = (all: string[], allDone: boolean) => {
    if (!allDone) {
      setSections(all, true)
      return
    }
    showAlert('إلغاء تعليم السورة', 'هتشيل علامة الحفظ من كل مقاطع السورة؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'إلغاء التعليم', style: 'destructive', onPress: () => setSections(all, false) },
    ])
  }

  /** A section opens with its own ayat in focus and the rest blurred. */
  const openAyah = (surah: number, ayah: number, to?: number) =>
    router.push(
      (to
        ? `/quran/${surah}?ayah=${ayah}&focusFrom=${ayah}&focusTo=${to}`
        : `/quran/${surah}?ayah=${ayah}`) as never
    )
  const openRelated = (sec: MemSection) =>
    router.push({ pathname: '/quran/related', params: { id: sec.id } } as never)
  const openSetup = () => router.push('/quran/memorize-setup' as never)
  const openSimilar = (sec: MemSection) =>
    router.push({ pathname: '/tadabbur/similar', params: { section: sec.id } } as never)

  const title = plan ? `حفظ سورة ${SURAH_NAMES[plan.id] ?? toArabicNum(plan.id)}` : 'حفظ القرآن'
  const meta = plan
    ? `${toArabicNum((AYAH_COUNTS as number[])[plan.id - 1] ?? 0)} آية · حفظت ${toArabicNum(doneCount)} من ${toArabicNum(ids.length)} مقاطع`
    : 'اختر السورة اللي هتحفظها'

  const header = plan ? (
    <Text style={[s.hint, { color: ON_FOG.muted }]}>
      اضغط على المقطع ليفتح في المصحف، وعلى ✓ لتعلّمه محفوظًا
    </Text>
  ) : (
    <View style={s.top}>
      <EmptyState
        icon="memorize"
        title="اختر السورة اللي هتحفظها"
        hint="وسنرسم لك خريطتها الذهنية مقطعًا مقطعًا."
      />
      <PrimaryButton label="اختر السورة" onPress={openSetup} />
    </View>
  )

  return (
    <FogScreen cover={MEMORIZE_COVER}>
      <PlaylistPage
        cover={MEMORIZE_COVER}
        fog
        fadeTail={72}
        title={title}
        meta={meta}
        data={plan ? [0] : []}
        keyExtractor={(i) => String(i)}
        renderItem={() => (
          <SectionMindMap
            branches={tree}
            memorized={memorized}
            onOpenAyah={openAyah}
            onOpenRelated={openRelated}
            onToggle={(sec) => toggleSection(sec.id)}
            onToggleAll={toggleAll}
            onOpenSimilar={openSimilar}
            onRecite={(surah, from, to) => router.push(`/quran/recite?surah=${surah}&from=${from}&to=${to}` as never)}
          />
        )}
        extraData={memorized}
        ListHeaderComponent={header}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
      />

      {/* Back, the theme index and changing the surah float over the cover. */}
      <ScreenHeader
        style={[s.floating, { top: insets.top }]}
        title=""
        right={
          <View style={s.headerActions}>
            <HeaderAction icon="link" onPress={() => router.push('/quran/related' as never)} />
            {plan ? <HeaderAction icon="edit" onPress={openSetup} /> : null}
          </View>
        }
      />
    </FogScreen>
  )
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const { colors, radius, shadows } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.97}>
      <View
        style={[
          s.primaryBtn,
          { backgroundColor: FOG_GLASS.onFill, borderColor: FOG_GLASS.onRim, borderWidth: 1, borderRadius: radius.md },
        ]}
      >
        <Text style={[s.primaryTxt, { color: ON_FOG.text }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200 },
  top: { gap: 14, paddingTop: 8, paddingBottom: 16 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  headerActions: { flexDirection: 'row', gap: 8 },
  hint: { fontSize: 12, textAlign: 'center', lineHeight: 19, paddingTop: 8, paddingBottom: 14 },
  primaryBtn: { paddingVertical: 15, alignItems: 'center' },
  primaryTxt: { fontSize: 15, fontWeight: '800' },
})
