import React, { useMemo, useState } from 'react'
import { I18nManager, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import Svg, { Circle, Line } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage } from '@/components/Playlist'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, ListRow, NumberTile, SearchField, EmptyState, useFogPalette,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { useMemorize } from '@/store/memorize'
import { alpha } from '@/theme/tokens'
import {
  MEMORIZE_COVER, allThemes, sectionById, surahName, themeSections, themesOfSection, toArabicNum,
  type MemSection,
} from '@/memorizeMap'

const PAD = 16
const GUTTER = 28 // the trunk runs down the middle of this gap
const CENTER_PAD = 14

/**
 * The thematic links of `related_map.json` as a mind map.
 *
 * - `?id=2.5` — the themes that section belongs to, one map per theme.
 * - `?theme=…` — that one theme.
 * - neither — an index of every theme.
 *
 * Each map is the theme in the centre with the sections that tell it above
 * and below, tied to it by a dashed trunk. Tapping a section opens the
 * mushaf on its first ayah.
 */
export default function RelatedMapScreen() {
  const { id, theme } = useLocalSearchParams<{ id?: string; theme?: string }>()
  const insets = useSafeAreaInsets()
  const current = id ? sectionById(id) : undefined
  const themes = useMemo(() => (id ? themesOfSection(id) : theme ? [theme] : []), [id, theme])

  if (!id && !theme) return <ThemeIndex />

  // A section's own map is named for that section; a theme's for the theme.
  const title = current ? current.title : theme ?? 'خريطة الارتباط'
  const meta = current
    ? `سورة ${surahName(current.surah)} · الآيات ${toArabicNum(current.from)}–${toArabicNum(current.to)} · ${toArabicNum(themes.length)} ${themes.length === 1 ? 'موضوع' : 'مواضيع'}`
    : `${toArabicNum(themeSections(theme!).length)} مواضع في المصحف`

  return (
    <FogScreen cover={MEMORIZE_COVER}>
      <PlaylistPage
        cover={MEMORIZE_COVER}
        fog
        fadeTail={72}
        title={title}
        meta={meta}
        data={themes.length ? [0] : []}
        keyExtractor={(i) => String(i)}
        renderItem={() => <ThemeMaps themes={themes} current={current} />}
        ListEmptyComponent={
          <EmptyState icon="link" title="لا روابط لهذا المقطع" hint="لم يرد موضوعه في سور أخرى." />
        }
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
      />
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" />
    </FogScreen>
  )
}

function ThemeMaps({ themes, current }: { themes: string[]; current?: MemSection }) {
  const { ON_FOG } = useFogPalette()
  const { colors, radius } = useTokens()
  const [active, setActive] = useState(themes[0])
  const shown = themes.includes(active) ? active : themes[0]

  return (
    <View style={s.body}>
      {themes.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chips}
        >
          {themes.map((t) => {
            const on = t === shown
            return (
              <PressableScale key={t} onPress={() => setActive(t)} haptic="Light" scaleTo={0.95}>
                <View
                  style={[
                    s.chip,
                    {
                      borderRadius: radius.full,
                      backgroundColor: on ? colors.primary : colors.surface,
                      borderColor: on ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[s.chipTxt, { color: on ? colors.textOnPrimary : colors.textPrimary }]}>
                    {t}
                  </Text>
                </View>
              </PressableScale>
            )
          })}
        </ScrollView>
      ) : null}

      <Text style={[s.hint, { color: ON_FOG.muted }]}>
        اضغط على أي موضع لتفتحه في المصحف
      </Text>

      <ThemeMap key={shown} theme={shown} currentId={current?.id} />
    </View>
  )
}

/* ────────────────────────────── the map ────────────────────────────── */

type RowBox = { y: number; h: number }

function ThemeMap({ theme, currentId }: { theme: string; currentId?: string }) {
  const { ON_FOG } = useFogPalette()
  const router = useRouter()
  const { colors, radius } = useTokens()
  const sections = useMemo(() => themeSections(theme), [theme])
  // The same «حفظتها» marks the surah's mind map keeps, so either place
  // shows what is done.
  const memorized = useMemorize((st) => st.memorized)
  const toggleSection = useMemorize((st) => st.toggleSection)

  const [width, setWidth] = useState(0)
  const [rows, setRows] = useState<Record<string, RowBox>>({})
  const [center, setCenter] = useState<RowBox | null>(null)

  // Half above the centre, half below, two to a row.
  const half = Math.ceil(sections.length / 2)
  const top = chunk(sections.slice(0, half), 2)
  const bottom = chunk(sections.slice(half), 2)

  const nodeW = width ? (width - GUTTER) / 2 : 0
  const mid = width / 2
  const rtl = I18nManager.isRTL
  /** Slot 0 of a row sits on the reading side: the right in RTL. */
  const innerEdge = (slot: number) => {
    const startSide = rtl ? 'right' : 'left'
    const side = slot === 0 ? startSide : startSide === 'right' ? 'left' : 'right'
    return side === 'right' ? mid + GUTTER / 2 : mid - GUTTER / 2
  }

  const open = (sec: MemSection) =>
    router.push(`/quran/${sec.surah}?ayah=${sec.from}&focusFrom=${sec.from}&focusTo=${sec.to}` as never)

  const line = alpha(ON_FOG.text, 0.45)
  const ready = width > 0 && center && Object.keys(rows).length === top.length + bottom.length

  const renderRow = (row: MemSection[], key: string) => (
    <View
      key={key}
      style={s.row}
      onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout
        setRows((r) => (r[key]?.y === y && r[key]?.h === height ? r : { ...r, [key]: { y, h: height } }))
      }}
    >
      {row.map((sec) => (
        <MapNode
          key={sec.id}
          section={sec}
          width={nodeW}
          current={sec.id === currentId}
          done={!!memorized[sec.id]}
          onToggle={() => toggleSection(sec.id)}
          onPress={() => open(sec)}
        />
      ))}
      {row.length === 1 ? <View style={{ width: nodeW }} /> : null}
    </View>
  )

  return (
    <View
      style={s.map}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {ready ? (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* Trunk: first row → centre → last row, down the middle gutter. */}
          {top.length ? (
            <Line
              x1={mid} y1={rows['t0'].y + rows['t0'].h / 2}
              x2={mid} y2={center!.y + CENTER_PAD}
              stroke={line} strokeWidth={1.5} strokeDasharray="5,4"
            />
          ) : null}
          {bottom.length ? (
            <Line
              x1={mid} y1={center!.y + center!.h - CENTER_PAD}
              x2={mid} y2={rows[`b${bottom.length - 1}`].y + rows[`b${bottom.length - 1}`].h / 2}
              stroke={line} strokeWidth={1.5} strokeDasharray="5,4"
            />
          ) : null}
          {/* Twigs: each node's inner edge to the trunk. */}
          {[...top.map((r, i) => ['t' + i, r] as const), ...bottom.map((r, i) => ['b' + i, r] as const)].map(
            ([key, row]) => {
              const box = rows[key]
              const y = box.y + box.h / 2
              return row.map((_, slot) => (
                <React.Fragment key={key + slot}>
                  <Line
                    x1={innerEdge(slot)} y1={y} x2={mid} y2={y}
                    stroke={line} strokeWidth={1.5} strokeDasharray="5,4"
                  />
                  <Circle cx={mid} cy={y} r={3.5} fill={colors.secondary} />
                </React.Fragment>
              ))
            }
          )}
        </Svg>
      ) : null}

      {top.map((row, i) => renderRow(row, 't' + i))}

      <View
        style={s.centerWrap}
        onLayout={(e) => {
          const { y, height } = e.nativeEvent.layout
          setCenter((c) => (c?.y === y && c?.h === height ? c : { y, h: height }))
        }}
      >
        <View
          style={[
            s.center,
            {
              borderRadius: radius.lg,
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.secondary,
            },
          ]}
        >
          <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(colors.secondary, 0.14), borderRadius: radius.lg }]} />
          <Text style={[s.centerTitle, { color: colors.textPrimary }]}>{theme}</Text>
          <Text style={[s.centerMeta, { color: colors.secondary }]}>
            محور موضوعي واحد · {toArabicNum(sections.length)} مواضع
          </Text>
        </View>
      </View>

      {bottom.map((row, i) => renderRow(row, 'b' + i))}
    </View>
  )
}

function MapNode({
  section, width, current, done, onToggle, onPress,
}: {
  section: MemSection
  width: number
  current: boolean
  /** Marked memorized. */
  done: boolean
  onToggle: () => void
  onPress: () => void
}) {
  const { colors, radius } = useTokens()
  if (!width) return null
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96}>
      <View
        style={[
          s.node,
          {
            width,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceSolid,
            borderColor: current ? colors.primary : alpha(colors.success, 0.55),
            borderWidth: current ? 2 : 1,
          },
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius.md,
              backgroundColor: alpha(current ? colors.primary : colors.success, current ? 0.14 : 0.08),
            },
          ]}
        />
        <Text style={[s.nodeTitle, { color: colors.textPrimary }]}>
          {surahName(section.surah)} · {toArabicNum(section.id)}
        </Text>
        <Text style={[s.nodeMeta, { color: current ? colors.primary : colors.success }]}>
          الآيات {toArabicNum(section.from)}–{toArabicNum(section.to)}
        </Text>
        <Text style={[s.nodeSub, { color: colors.textSecondary }]}>
          {section.title}
        </Text>
        {/* «حفظتها»: a round tick in the corner, on and off with a tap. */}
        <PressableScale onPress={onToggle} haptic="Light" scaleTo={0.85} style={s.tickWrap}>
          <View
            style={[
              s.tick,
              {
                backgroundColor: done ? colors.success : colors.surfaceSolid,
                borderColor: done ? colors.success : alpha(colors.textSecondary, 0.45),
              },
            ]}
          >
            {done ? <Icon name="check" size={13} color={colors.textOnPrimary} /> : null}
          </View>
        </PressableScale>
      </View>
    </PressableScale>
  )
}

/* ─────────────────────────── theme index ─────────────────────────── */

function ThemeIndex() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [q, setQ] = useState('')
  const themes = useMemo(() => allThemes(), [])
  const shown = q.trim() ? themes.filter((t) => t.name.includes(q.trim())) : themes

  return (
    <FogScreen cover={MEMORIZE_COVER}>
      <PlaylistPage
        cover={MEMORIZE_COVER}
        fog
        fadeTail={72}
        title="خرائط الارتباط"
        meta={`${toArabicNum(themes.length)} موضوعًا · الموضوع الواحد في سور القرآن`}
        data={shown}
        keyExtractor={(t) => t.name}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        pinned={<SearchField value={q} onChangeText={setQ} placeholder="ابحث عن موضوع" />}
        renderItem={({ item: t, index: i }) => (
          <View style={s.rowGap}>
            <ListRow
              title={t.name}
              subtitle={`${toArabicNum(t.ids.length)} مواضع في ${toArabicNum(new Set(t.ids.map((x) => x.split('.')[0])).size)} سور`}
              leading={<NumberTile value={toArabicNum(i + 1)} />}
              onPress={() =>
                router.push({ pathname: '/quran/related', params: { theme: t.name } } as never)
              }
            />
          </View>
        )}
      />
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" />
    </FogScreen>
  )
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

const s = StyleSheet.create({
  body: { gap: 14, paddingTop: 8 },
  list: { paddingHorizontal: PAD, paddingBottom: 200 },
  rowGap: { marginBottom: 10 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  hint: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  chipTxt: { fontSize: 13, fontWeight: '700' },

  map: { gap: 14, paddingVertical: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  node: {
    borderWidth: 1, paddingVertical: 12, paddingHorizontal: 10,
    alignItems: 'center', gap: 3, overflow: 'hidden',
  },
  nodeTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  nodeMeta: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  nodeSub: { fontSize: 11, textAlign: 'center', lineHeight: 16 },
  tickWrap: { position: 'absolute', top: 6, start: 6 },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },

  centerWrap: { alignItems: 'center', paddingVertical: CENTER_PAD },
  center: {
    borderWidth: 1.5, paddingVertical: 16, paddingHorizontal: 22,
    alignItems: 'center', gap: 4, minWidth: '62%', maxWidth: '86%', overflow: 'hidden',
  },
  centerTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  centerMeta: { fontSize: 13, textAlign: 'center' },
})
