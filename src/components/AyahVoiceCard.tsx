import React, { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useAyahAudio, useVoiceProgress } from '@/store/ayahAudio'
import { VOICES, type Voice } from '@/services/ayahAudio'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { SurfaceCard, IconBadge } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function sizeLabel(mb: number) {
  return mb >= 1000
    ? `${toArabicNum(Math.round(mb / 100) / 10).replace('.', '٫')} جيجا`
    : `${toArabicNum(mb)} ميجا`
}

/**
 * The mushaf's voices, ayah by ayah: which one recites, and for each one how
 * much is on the device and the switch to fetch the rest. Any number can be
 * downloaded; the one ticked is the one the mushaf plays.
 */
export function AyahVoiceCard() {
  const { colors, typography } = useTokens()
  const refresh = useAyahAudio((s) => s.refresh)
  const voice = useAyahAudio((s) => s.voice)

  useEffect(() => { refresh() }, [refresh])

  const usable = canStoreFiles()

  return (
    <SurfaceCard padding={0}>
      <View style={s.head}>
        <IconBadge icon="headphones" size={38} />
        <View style={s.flex}>
          <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.body }]}>
            القارئ في المصحف
          </Text>
          <Text style={[s.sub, { color: colors.textSecondary }]}>
            {usable
              ? 'اختار القارئ اللي يشتغل لما تسمع من المصحف. ممكن تحمّل أكتر من قارئ، والآية اللي تسمعها بتتحفظ لوحدها.'
              : NO_STORAGE_REASON}
          </Text>
        </View>
      </View>

      {VOICES.map((v) => (
        <View key={v.id}>
          <View style={[s.rule, { backgroundColor: colors.separator }]} />
          <VoiceRow v={v} chosen={voice === v.id} usable={usable} />
        </View>
      ))}
    </SurfaceCard>
  )
}

function VoiceRow({ v, chosen, usable }: { v: Voice; chosen: boolean; usable: boolean }) {
  const { colors, radius } = useTokens()
  const setVoice = useAyahAudio((s) => s.setVoice)
  const start = useAyahAudio((s) => s.start)
  const pause = useAyahAudio((s) => s.pause)
  const remove = useAyahAudio((s) => s.remove)
  const total = useAyahAudio((s) => s.total)
  const { status, done, failed } = useVoiceProgress(v.id)

  const pct = total ? Math.floor((done / total) * 100) : 0
  const sub =
    status === 'done' ? 'محمّل كله — يشتغل بدون إنترنت'
      : status === 'downloading' ? `جارٍ التحميل · ${toArabicNum(pct)}٪`
        : done > 0 ? `محمّل ${toArabicNum(pct)}٪ · ${toArabicNum(done)} آية`
          : `حوالي ${sizeLabel(v.approxMB)} للمصحف كله`

  const Btn = ({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.95}>
      <View
        style={[
          s.btn,
          {
            borderRadius: radius.sm,
            backgroundColor: primary ? colors.primary : 'transparent',
            borderColor: primary ? colors.primary : colors.borderControl,
          },
        ]}
      >
        <Text style={[s.btnTxt, { color: primary ? colors.textOnPrimary : colors.textPrimary }]}>{label}</Text>
      </View>
    </PressableScale>
  )

  return (
    <View style={[s.row, chosen && { backgroundColor: alpha(colors.primary, 0.08) }]}>
      <PressableScale onPress={() => setVoice(v.id)} haptic="Light" scaleTo={0.98}>
        <View style={s.pick}>
          <View style={[s.radio, { borderColor: chosen ? colors.primary : colors.border }]}>
            {chosen ? <View style={[s.dot, { backgroundColor: colors.primary }]} /> : null}
          </View>
          <View style={s.flex}>
            <Text style={[s.name, { color: chosen ? colors.primary : colors.textPrimary }]}>
              {v.name}
            </Text>
            <Text style={[s.sub, { color: colors.textSecondary }]}>
              {chosen ? 'ده اللي بيشتغل في المصحف · ' : ''}{sub}
            </Text>
          </View>
          {status === 'done' ? <Icon name="check" size={16} color={colors.success ?? colors.primary} /> : null}
        </View>
      </PressableScale>

      {usable && (status === 'downloading' || (done > 0 && status !== 'done')) ? (
        <View style={[s.track, { backgroundColor: colors.separator, borderRadius: radius.full }]}>
          <View style={[s.fill, { width: `${pct}%`, backgroundColor: colors.primary, borderRadius: radius.full }]} />
        </View>
      ) : null}

      {failed > 0 && status !== 'downloading' ? (
        <Text style={[s.sub, { color: colors.warning, marginTop: 6 }]}>
          {toArabicNum(failed)} آية ما اتحمّلتش — اضغط «كمّل» تاني
        </Text>
      ) : null}

      {usable ? (
        <View style={s.actions}>
          {status === 'downloading' ? (
            <Btn label="إيقاف مؤقت" onPress={() => pause(v.id)} />
          ) : status !== 'done' ? (
            <Btn label={done > 0 ? 'كمّل التحميل' : 'حمّل'} onPress={() => start(v.id)} primary />
          ) : null}
          {done > 0 ? <Btn label="احذف" onPress={() => remove(v.id)} /> : null}
        </View>
      ) : null}
    </View>
  )
}

/**
 * The reciters as a row of chips, for choosing the voice where the listening
 * starts. A small mark on each one already downloaded in full.
 */
export function VoiceChips() {
  const { colors, radius } = useTokens()
  const voice = useAyahAudio((s) => s.voice)
  const setVoice = useAyahAudio((s) => s.setVoice)
  const byVoice = useAyahAudio((s) => s.byVoice)
  const refresh = useAyahAudio((s) => s.refresh)
  useEffect(() => { refresh() }, [refresh])

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {VOICES.map((v) => {
        const on = voice === v.id
        const ready = byVoice[v.id]?.status === 'done'
        return (
          <PressableScale key={v.id} onPress={() => setVoice(v.id)} haptic="Light" scaleTo={0.95}>
            <View
              style={[
                s.chip,
                {
                  borderRadius: radius.full,
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? colors.primary : alpha(colors.textSecondary, 0.06),
                },
              ]}
            >
              {ready ? <Icon name="download" size={12} color={on ? colors.textOnPrimary : colors.primary} /> : null}
              <Text style={[s.chipTxt, { color: on ? colors.textOnPrimary : colors.textPrimary }]}>{v.short}</Text>
            </View>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  chips: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  chipTxt: { fontSize: 13, fontWeight: '700' },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  title: { fontWeight: '700', textAlign: 'left' },
  sub: { fontSize: 12, lineHeight: 19, marginTop: 2, textAlign: 'left', writingDirection: 'rtl' },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  row: { paddingHorizontal: 16, paddingVertical: 12 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontSize: 14.5, fontWeight: '700', textAlign: 'left' },
  track: { height: 5, marginTop: 10, marginStart: 34, overflow: 'hidden' },
  fill: { height: 5 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10, marginStart: 34 },
  btn: { borderWidth: 1, paddingVertical: 7, paddingHorizontal: 16, alignItems: 'center' },
  btnTxt: { fontSize: 13, fontWeight: '700' },
})
