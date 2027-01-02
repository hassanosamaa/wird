import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { SettingsPage, SettingsGroup, SettingsRow } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { MADANI_PAGES } from '@/madani'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { useMadani, useMadaniTajweed } from '@/store/madani'
import { useQuranStore, type MushafStyle } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const STYLES: { id: MushafStyle; icon: IconName; label: string; desc: string }[] = [
  {
    id: 'flow', icon: 'textSize', label: 'مصحف التطبيق',
    desc: 'السورة ورا بعضها، وتكبّر الخط براحتك، ومعاه ألوان التجويد ووضع الحفظ',
  },
  {
    id: 'madani', icon: 'mushaf', label: 'مصحف المدينة',
    desc: 'زي مصحف الجامع: ٦٠٤ صفحة، نفس الخط ونفس السطور، وتكبّر الخط لو حبيت، ومعاه ألوان التجويد ووضع الحفظ',
  },
]

/** One print of the Madani mushaf, kept whole on the phone or not. */
function Keep({ label, size, use }: { label: string; size: string; use: typeof useMadani }) {
  const { colors, radius } = useTokens()
  const { status, done, failed, refresh, start, pause, remove } = use()
  useEffect(() => { refresh() }, [refresh])
  const pct = Math.floor((done / MADANI_PAGES) * 100)

  const desc =
    status === 'done' ? 'محمّل كله — بدون إنترنت'
      : status === 'downloading' ? `جارٍ التحميل · ${toArabicNum(pct)}٪`
        : failed > 0 ? `${toArabicNum(failed)} صفحة ما اتحمّلتش — اضغط تحميل تاني`
          : done > 0 ? `محمّل ${toArabicNum(done)} صفحة من ${toArabicNum(MADANI_PAGES)}`
            : `حوالي ${size} ميجا`

  const Btn = ({ icon, name, onPress, primary }: {
    icon: 'download' | 'pause' | 'trash'; name: string; onPress: () => void; primary?: boolean
  }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={`${name}: ${label}`}>
      <View style={[s.btn, { borderRadius: radius.full, backgroundColor: primary ? colors.primary : colors.surface2 }]}>
        <Icon name={icon} size={16} color={primary ? colors.textOnPrimary : icon === 'trash' ? colors.error : colors.textPrimary} />
      </View>
    </PressableScale>
  )

  return (
    <SettingsRow
      icon={status === 'done' ? 'check' : 'download'}
      iconColor={status === 'done' ? colors.success : undefined}
      label={label}
      desc={desc}
      right={canStoreFiles() ? (
        <View style={s.btns}>
          {status === 'downloading' ? (
            <Btn icon="pause" name="إيقاف التحميل" onPress={pause} />
          ) : status !== 'done' ? (
            <Btn icon="download" name="تحميل" onPress={() => void start()} primary />
          ) : null}
          {done > 0 ? <Btn icon="trash" name="حذف" onPress={remove} /> : null}
        </View>
      ) : <View />}
    />
  )
}

/** Which mushaf the app opens, and keeping the Madani one on the phone. */
export default function MushafStyleScreen() {
  const { colors } = useTokens()
  const style = useQuranStore((s) => s.mushafStyle)
  const setStyle = useQuranStore((s) => s.setMushafStyle)

  return (
    <SettingsPage title="شكل المصحف">
      <SettingsGroup
        title="اقرأ من"
        footer="العلامات والورد والختمة وآخر موضع مشتركين بين الاتنين. روابط مقاطع الحفظ بتفتح دايمًا في مصحف التطبيق."
      >
        {STYLES.map((o) => (
          <SettingsRow
            key={o.id}
            icon={o.icon}
            iconColor={style === o.id ? colors.primary : undefined}
            label={o.label}
            desc={o.desc}
            onPress={() => setStyle(o.id)}
            right={style === o.id ? <Icon name="check" size={20} color={colors.primary} /> : <View style={s.tickSpace} />}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup
        title="التحميل"
        footer={canStoreFiles() ? 'من غير ما تحمّله كله، كل صفحة تفتحها بتنزل مرة واحدة وتتحفظ.' : NO_STORAGE_REASON}
      >
        <Keep label="مصحف المدينة كله" size="٨٦" use={useMadani} />
        <Keep label="مصحف المدينة بألوان التجويد" size="١٥٩" use={useMadaniTajweed} />
      </SettingsGroup>
    </SettingsPage>
  )
}

const s = StyleSheet.create({
  tickSpace: { width: 20 },
  btns: { flexDirection: 'row', gap: 8 },
  btn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
})
