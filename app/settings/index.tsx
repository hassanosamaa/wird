import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Updates from 'expo-updates'
import { useSettings } from '@/store/settings'
import { useQuranStore, type NightShift } from '@/store/quran'
import { useMemorize } from '@/store/memorize'
import { useMyBook } from '@/store/myBook'
import { useAyahAudio } from '@/store/ayahAudio'
import { useOfflineQuran } from '@/store/offlineQuran'
import { voiceOf } from '@/services/ayahAudio'
import { bookById } from '@/tazkiyahBooks'
import { SURAH_NAMES } from '@/api'
import { ThemeModePicker } from '@/components/ThemeModePicker'
import { SettingsPage, SettingsGroup, SettingsRow, SettingsSwitch } from '@/components/SettingsGroup'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const NIGHT_LABEL: Record<NightShift, string> = { off: 'إيقاف', auto: 'تلقائي', on: 'دائم' }
const NIGHT_NEXT: Record<NightShift, NightShift> = { off: 'auto', auto: 'on', on: 'off' }

export default function SettingsScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const {
    language, wifiOnlyDownload, autoPlayNext,
    setLanguage, setWifiOnly, setAutoPlayNext,
  } = useSettings()
  const {
    keepAwake, setKeepAwake, nightShift, setNightShift,
    readerBrightness, setReaderBrightness, mushafStyle,
  } = useQuranStore()
  const voice = useAyahAudio((s) => s.voice)
  const offline = useOfflineQuran()
  const plan = useMemorize((s) => s.plan)
  const bookId = useMyBook((s) => s.bookId)
  const book = bookId ? bookById(bookId) : null

  const offlineValue =
    offline.status === 'ready' ? 'محمّل'
      : offline.status === 'downloading' ? `${toArabicNum(Math.round(offline.progress * 100))}٪`
        : 'غير محمّل'

  return (
    <SettingsPage title="الإعدادات">
      <SettingsGroup title="المظهر">
        <ThemeModePicker />
      </SettingsGroup>

      <SettingsGroup title="القرآن">
        <SettingsRow
          icon="mushaf"
          label="شكل المصحف"
          value={mushafStyle === 'madani' ? 'مصحف المدينة' : 'مصحف التطبيق'}
          onPress={() => router.push('/settings/mushaf' as never)}
        />
        <SettingsRow
          icon="headphones"
          label="القارئ في المصحف"
          value={voiceOf(voice).short}
          onPress={() => router.push('/settings/voices' as never)}
        />
        <SettingsRow
          icon="download"
          label="القراءة بدون إنترنت"
          value={offlineValue}
          onPress={() => router.push('/settings/offline' as never)}
        />
        <SettingsRow
          icon="memorize"
          label="السورة اللي بتحفظها"
          value={plan ? (SURAH_NAMES[plan.id] ?? toArabicNum(plan.id)) : 'اختار'}
          onPress={() => router.push('/quran/memorize-setup' as never)}
        />
      </SettingsGroup>

      <SettingsGroup title="راحة القراءة">
        <SettingsSwitch
          icon="sun"
          label="إبقاء الشاشة مضاءة"
          value={keepAwake}
          onChange={setKeepAwake}
        />
        <SettingsRow
          icon="moon"
          label="تدفئة الألوان ليلًا"
          value={NIGHT_LABEL[nightShift]}
          onPress={() => setNightShift(NIGHT_NEXT[nightShift])}
        />
        <SettingsSwitch
          icon="settings"
          label="سطوع مخصص للقراءة"
          value={readerBrightness != null}
          onChange={(v) => setReaderBrightness(v ? 0.6 : null)}
        />
        {readerBrightness != null ? (
          <SettingsRow
            icon="sun"
            label={`مستوى السطوع · ${toArabicNum(Math.round(readerBrightness * 100))}٪`}
            right={
              <View style={s.steps}>
                <Step label="−" onPress={() => setReaderBrightness(readerBrightness - 0.1)} />
                <Step label="+" onPress={() => setReaderBrightness(readerBrightness + 0.1)} />
              </View>
            }
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="التطبيق">
        <SettingsRow
          icon="bell"
          label="الإشعارات"
          onPress={() => router.push('/notifications' as never)}
        />
        <SettingsRow
          icon="book"
          label="كتابي"
          value={book ? book.titleAr : 'اختار'}
          onPress={() => router.push('/mybook/pick' as never)}
        />
        <SettingsRow
          icon="share"
          label="لغة المحتوى"
          value={language === 'ar' ? 'عربي' : 'English'}
          onPress={() => setLanguage(language === 'ar' ? 'eng' : 'ar')}
        />
        <SettingsSwitch
          icon="wifi"
          label="التحميل عبر الواي فاي فقط"
          value={wifiOnlyDownload}
          onChange={setWifiOnly}
        />
        <SettingsSwitch
          icon="next"
          label="تشغيل التالي تلقائيًا"
          value={autoPlayNext}
          onChange={setAutoPlayNext}
        />
      </SettingsGroup>

      <View style={s.about}>
        <Text style={[s.appName, { color: colors.textPrimary }]}>رفيق المسلم</Text>
        <Text style={[s.version, { color: colors.textSecondary }]}>
          الإصدار ١٫٠٫٠ · البيانات من mp3quran.net
        </Text>
        <Text style={[s.version, { color: colors.textSecondary }]}>
          التحديث {Updates.updateId ? Updates.updateId.slice(0, 8) : 'الأصلي'}
        </Text>
      </View>
    </SettingsPage>
  )
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <Pressable
      onPress={onPress}
      style={[s.step, { backgroundColor: colors.surface2, borderColor: colors.border, borderRadius: radius.md }]}
    >
      <Text style={[s.stepGlyph, { color: colors.textPrimary }]}>{label}</Text>
    </Pressable>
  )
}

const s = StyleSheet.create({
  steps: { flexDirection: 'row', gap: 8 },
  step: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  stepGlyph: { fontSize: 17, fontWeight: '700' },
  about: { alignItems: 'center', marginTop: 36, gap: 5 },
  appName: { fontSize: 14, fontWeight: '700' },
  version: { fontSize: 11 },
})
