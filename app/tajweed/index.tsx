import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SurfaceCard } from '@/components/ui'
import { CoverScrollPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { tajweedColor } from '@/tajweed'
import { TAJWEED_BRANCHES, TAJWEED_KEY, TAJWEED_LESSONS, type TajweedBranch } from '@/tajweedLessons'
import { PACK_APPROX_MB, PACK_TOTAL, usePack } from '@/services/tajweedAudio'
import { useMarks } from '@/store/unlocks'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const TOTAL = TAJWEED_LESSONS.length
const TAJWEED_COVER = require('../../assets/tajweed-cover.jpg')

/**
 * «اتعلم التجويد»: the rules as a mind map.
 *
 * «التجويد» at the root, its seven branches hanging off a spine below it,
 * each in the colour the coloured mushaf gives it, with its lessons as
 * chips. A chip opens the lesson. Above it all, until it is done, the
 * download of the lessons' sound — the lessons wait for it.
 */
export default function TajweedMapScreen() {
  const router = useRouter()
  const { colors, radius, typography } = useTokens()
  const marks = useMarks(TAJWEED_KEY, TOTAL)
  const done = Object.keys(marks).length
  const pack = usePack()

  const open = (id: string) => {
    if (!pack.ready) {
      showAlert('حمّل صوت الدروس الأول', `الدروس بتشتغل بصوت الحصري من على جهازك. هنحمّل الصوت بالنت بتاعك مرة واحدة، حوالي ${toArabicNum(PACK_APPROX_MB)} ميجا، وبعدها كله من غير نت.`, [
        { text: 'بعدين', style: 'cancel' },
        { text: 'حمّل دلوقتي', onPress: () => void pack.download(true) },
      ])
      return
    }
    router.push(`/tajweed/${id}` as never)
  }

  return (
    // The cover look of the other learning pages: the picture across the
    // top with the title over it, the map scrolling up over its blur.
    <CoverScrollPage
      cover={TAJWEED_COVER}
      title="اتعلم التجويد"
      meta={done === 0
        ? `${toArabicNum(TOTAL)} درس · شرح وسماع بصوت الحصري`
        : `خلّصت ${toArabicNum(done)} من ${toArabicNum(TOTAL)} درس · بصوت الحصري`}
    >
      <View style={s.body}>
        {!pack.ready ? <DownloadCard pack={pack} /> : null}

        {/* The root: what the whole map is, and how much of it is done. */}
        <SurfaceCard padding={18}>
          <View style={s.rootRow}>
            <View style={[s.rootBadge, { backgroundColor: alpha(colors.primary, 0.16), borderRadius: radius.full }]}>
              <Icon name="school" size={22} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={[s.rootTitle, { color: colors.textPrimary, fontSize: typography.subtitle }]}>التجويد</Text>
              <Text style={[s.rootMeta, { color: colors.textSecondary, fontSize: typography.caption }]}>
                {done === 0
                  ? `${toArabicNum(TOTAL)} درس في ${toArabicNum(TAJWEED_BRANCHES.length)} فروع · ابدأ بأي فرع`
                  : `خلّصت ${toArabicNum(done)} من ${toArabicNum(TOTAL)} درس`}
              </Text>
            </View>
          </View>
          <View style={[s.track, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
            <View style={[s.fill, { width: `${Math.round((done / TOTAL) * 100)}%`, backgroundColor: colors.success, borderRadius: radius.full }]} />
          </View>
        </SurfaceCard>

        <View style={s.tree}>
          {TAJWEED_BRANCHES.map((b, i) => (
            <Branch
              key={b.id}
              branch={b}
              last={i === TAJWEED_BRANCHES.length - 1}
              marks={marks}
              locked={!pack.ready}
              onOpen={open}
            />
          ))}
        </View>
      </View>
    </CoverScrollPage>
  )
}

function Branch({
  branch, last, marks, locked, onOpen,
}: {
  branch: TajweedBranch
  last: boolean
  marks: Record<number, number>
  locked: boolean
  onOpen: (id: string) => void
}) {
  const { colors, radius, typography, isDark } = useTokens()
  const ink = tajweedColor(branch.code, isDark) ?? colors.primary
  const numberOf = (id: string) => TAJWEED_LESSONS.findIndex((l) => l.id === id) + 1
  const doneHere = branch.lessons.filter((l) => marks[numberOf(l.id)] != null).length
  const glass = useGlass()

  return (
    <View style={s.branch}>
      {/* The spine on the start side, a dot in the branch's colour where it hangs. */}
      <View style={s.spineCol}>
        <View style={[s.spine, { backgroundColor: isDark ? 'rgba(255,255,255,0.35)' : colors.borderStrong, bottom: last ? '70%' : 0 }]} />
        <View style={[s.knot, { backgroundColor: ink, borderColor: colors.bgFrom }]} />
      </View>

      <View style={[s.branchCard, { borderColor: glass.border, borderRadius: radius.card, overflow: 'hidden' }]}>
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.card} />
        <View style={s.branchHead}>
          <Text style={[s.branchTitle, { color: colors.textPrimary, fontSize: typography.body }]}>{branch.title}</Text>
          <Text style={[s.branchCount, { color: doneHere === branch.lessons.length ? colors.success : colors.textSecondary }]}>
            {toArabicNum(doneHere)}/{toArabicNum(branch.lessons.length)}
          </Text>
        </View>
        <Text style={[s.intro, { color: colors.textSecondary, fontSize: typography.caption }]}>{branch.intro}</Text>

        <View style={s.chips}>
          {branch.lessons.map((l) => {
            const n = numberOf(l.id)
            const isDone = marks[n] != null
            const lInk = tajweedColor(l.code, isDark) ?? colors.secondary
            return (
              <PressableScale key={l.id} onPress={() => onOpen(l.id)} haptic="Light" scaleTo={0.95} accessibilityLabel={l.title}>
                <View
                  style={[
                    s.chip,
                    {
                      borderRadius: radius.full,
                      borderColor: isDone ? colors.success : colors.borderControl,
                      backgroundColor: isDone ? alpha(colors.success, 0.12) : 'transparent',
                    },
                  ]}
                >
                  {isDone ? (
                    <Icon name="check" size={13} color={colors.success} />
                  ) : locked ? (
                    <Icon name="lock" size={12} color={colors.textSecondary} />
                  ) : (
                    <View style={[s.chipDot, { backgroundColor: lInk }]} />
                  )}
                  <Text style={[s.chipTxt, { color: colors.textPrimary }]}>{l.title}</Text>
                </View>
              </PressableScale>
            )
          })}
        </View>
      </View>
    </View>
  )
}

function DownloadCard({ pack }: { pack: ReturnType<typeof usePack> }) {
  const { colors, radius, typography } = useTokens()
  const busy = pack.progress != null
  const pct = busy ? (pack.progress ?? 0) / PACK_TOTAL : pack.saved / PACK_TOTAL

  return (
    <SurfaceCard padding={16}>
      <View style={s.dlRow}>
        <Icon name="download" size={22} color={colors.primary} />
        <View style={s.flex}>
          <Text style={[s.dlTitle, { color: colors.textPrimary, fontSize: typography.body }]}>حمّل صوت الدروس الأول</Text>
          <Text style={[s.dlHint, { color: colors.textSecondary, fontSize: typography.caption }]}>
            {toArabicNum(PACK_TOTAL)} آية بصوت الحصري المرتّل، حوالي {toArabicNum(PACK_APPROX_MB)} ميجا. بعدها كل الدروس تشتغل من غير نت.
          </Text>
        </View>
      </View>

      {busy || pack.saved > 0 ? (
        <View style={[s.track, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
          <View style={[s.fill, { width: `${Math.round(pct * 100)}%`, backgroundColor: colors.primary, borderRadius: radius.full }]} />
        </View>
      ) : null}

      {pack.failed > 0 && !busy ? (
        <Text style={[s.dlHint, { color: colors.warning }]}>
          {toArabicNum(pack.failed)} آية متحمّلتش. اتأكد من النت وجرّب تاني.
        </Text>
      ) : null}

      <PressableScale onPress={busy ? pack.cancel : () => void pack.download()} haptic="Medium" scaleTo={0.97}>
        <View
          style={[
            s.dlBtn,
            busy
              ? { borderWidth: 1, borderColor: colors.borderControl, borderRadius: radius.lg }
              : { backgroundColor: colors.primary, borderRadius: radius.lg },
          ]}
        >
          <Text style={[s.dlBtnTxt, { color: busy ? colors.textPrimary : colors.textOnPrimary }]}>
            {busy
              ? `بيحمّل ${toArabicNum(pack.progress ?? 0)} من ${toArabicNum(PACK_TOTAL)} · إلغاء`
              : pack.saved > 0 ? 'كمّل التحميل' : 'حمّل الصوت'}
          </Text>
        </View>
      </PressableScale>
    </SurfaceCard>
  )
}

const SPINE = 22

const s = StyleSheet.create({
  body: { gap: 14 },
  flex: { flex: 1 },
  rootRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rootBadge: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  rootTitle: { fontWeight: '800', textAlign: 'start' },
  rootMeta: { textAlign: 'start', marginTop: 2 },
  track: { height: 6, marginTop: 14, overflow: 'hidden' },
  fill: { height: 6 },
  tree: { marginTop: -4 },
  branch: { flexDirection: 'row', alignItems: 'stretch' },
  spineCol: { width: SPINE, alignItems: 'center' },
  spine: { position: 'absolute', top: 0, width: 2 },
  knot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, marginTop: 22 },
  branchCard: { flex: 1, borderWidth: 1, padding: 14, gap: 6, marginVertical: 6 },
  branchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  branchTitle: { fontWeight: '800', textAlign: 'start', flexShrink: 1 },
  branchCount: { fontSize: 12, fontWeight: '700' },
  intro: { textAlign: 'start', lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingHorizontal: 12, height: 34 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipTxt: { fontSize: 13, fontWeight: '600' },
  dlRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dlTitle: { fontWeight: '800', textAlign: 'start' },
  dlHint: { textAlign: 'start', lineHeight: 19, marginTop: 2 },
  dlBtn: { marginTop: 12, paddingVertical: 13, alignItems: 'center' },
  dlBtnTxt: { fontSize: 14, fontWeight: '800' },
})
