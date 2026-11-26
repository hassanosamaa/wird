import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { SettingsPage, SettingsGroup, SettingsRow } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useAyahAudio, useVoiceProgress } from '@/store/ayahAudio'
import { VOICES, type Voice } from '@/services/ayahAudio'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function sizeLabel(mb: number) {
  return mb >= 1000
    ? `${toArabicNum(Math.round(mb / 100) / 10).replace('.', '٫')} جيجا`
    : `${toArabicNum(mb)} ميجا`
}

/** Which reciter the mushaf plays, and which ones are on the device. */
export default function VoicesScreen() {
  const refresh = useAyahAudio((s) => s.refresh)
  useEffect(() => { refresh() }, [refresh])
  const usable = canStoreFiles()

  return (
    <SettingsPage title="القارئ في المصحف" subtitle="آية آية، لما تسمع من المصحف">
      <SettingsGroup
        title="مين يقرأ"
        footer="القارئ اللي عليه العلامة هو اللي بيشتغل. اللي مش محمّل بيشتغل من النت، والآية اللي تسمعها بتتحفظ لوحدها."
      >
        {VOICES.map((v) => <ChooseRow key={v.id} v={v} />)}
      </SettingsGroup>

      <SettingsGroup
        title="التحميل"
        footer={usable ? 'حمّل أكتر من قارئ لو حابب، وكلهم يشتغلوا بدون إنترنت.' : NO_STORAGE_REASON}
      >
        {VOICES.map((v) => <DownloadRow key={v.id} v={v} usable={usable} />)}
      </SettingsGroup>
    </SettingsPage>
  )
}

function ChooseRow({ v }: { v: Voice }) {
  const { colors } = useTokens()
  const chosen = useAyahAudio((s) => s.voice === v.id)
  const setVoice = useAyahAudio((s) => s.setVoice)
  const { status } = useVoiceProgress(v.id)
  return (
    <SettingsRow
      icon="headphones"
      iconColor={chosen ? colors.primary : undefined}
      label={v.name}
      desc={status === 'done' ? 'محمّل — بدون إنترنت' : undefined}
      onPress={() => setVoice(v.id)}
      right={chosen ? <Icon name="check" size={20} color={colors.primary} /> : <View style={s.tickSpace} />}
    />
  )
}

function DownloadRow({ v, usable }: { v: Voice; usable: boolean }) {
  const { colors, radius } = useTokens()
  const start = useAyahAudio((s) => s.start)
  const pause = useAyahAudio((s) => s.pause)
  const remove = useAyahAudio((s) => s.remove)
  const total = useAyahAudio((s) => s.total)
  const { status, done, failed } = useVoiceProgress(v.id)
  const pct = total ? Math.floor((done / total) * 100) : 0

  const desc =
    status === 'done' ? 'محمّل كله'
      : status === 'downloading' ? `جارٍ التحميل · ${toArabicNum(pct)}٪`
        : failed > 0 ? `${toArabicNum(failed)} آية ما اتحمّلتش · ${toArabicNum(pct)}٪`
          : done > 0 ? `محمّل ${toArabicNum(pct)}٪`
            : `حوالي ${sizeLabel(v.approxMB)}`

  const Btn = ({ icon, onPress, primary }: { icon: 'download' | 'pause' | 'trash'; onPress: () => void; primary?: boolean }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View style={[s.btn, { borderRadius: radius.full, backgroundColor: primary ? colors.primary : colors.surface2 }]}>
        <Icon name={icon} size={16} color={primary ? colors.textOnPrimary : icon === 'trash' ? colors.error : colors.textPrimary} />
      </View>
    </PressableScale>
  )

  return (
    <View>
      <SettingsRow
        icon={status === 'done' ? 'check' : 'download'}
        iconColor={status === 'done' ? colors.success : undefined}
        label={v.short}
        desc={desc}
        right={
          usable ? (
            <View style={s.btns}>
              {status === 'downloading' ? (
                <Btn icon="pause" onPress={() => pause(v.id)} />
              ) : status !== 'done' ? (
                <Btn icon="download" onPress={() => start(v.id)} primary />
              ) : null}
              {done > 0 ? <Btn icon="trash" onPress={() => remove(v.id)} /> : null}
            </View>
          ) : undefined
        }
      />
      {usable && (status === 'downloading' || (done > 0 && status !== 'done')) ? (
        <View style={[s.track, { backgroundColor: colors.separator, borderRadius: radius.full }]}>
          <View style={[s.fill, { width: `${pct}%`, backgroundColor: colors.primary, borderRadius: radius.full }]} />
        </View>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  tickSpace: { width: 20 },
  btns: { flexDirection: 'row', gap: 8 },
  btn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, marginStart: 52, marginEnd: 16, marginBottom: 12, marginTop: -4, overflow: 'hidden' },
  fill: { height: 4 },
})
