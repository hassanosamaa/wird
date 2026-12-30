import React from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { SettingsPage } from '@/components/SettingsGroup'
import { PressableScale } from '@/components/PressableScale'
import { showAlert } from '@/components/AppAlert'
import { useTokens } from '@/theme/ThemeProvider'
import { pinHomeWidget } from '@/widget/homeWidgets'
import { askToPinPrayerWidget } from '@/widget/syncWidget'

interface Entry {
  title: string
  about: string
  /** Its picture, among the app's Android drawables: the one the launcher shows too. */
  image: string
  /** Width over height of the picture. */
  shape: number
  add: () => boolean | Promise<boolean>
}

const WIDGETS: Entry[] = [
  { title: 'الساعة والصلاة الجاية', about: 'الساعة والتاريخ، والوقت الباقي على الصلاة بينزل لوحده', image: 'widget_preview_clock', shape: 340 / 170, add: () => pinHomeWidget('clock') },
  { title: 'صلواتي', about: 'علّم على كل صلاة في وقتها، وتتسجّل في وردك', image: 'widget_preview_prayed', shape: 340 / 84, add: () => pinHomeWidget('prayed') },
  { title: 'السبحة', about: 'كل ضغطة تسبيحة، والعدد بيرجع للتطبيق', image: 'widget_preview_tasbih', shape: 1, add: () => pinHomeWidget('tasbih') },
  { title: 'أذكار الصباح والمساء', about: 'ذكر ورا ذكر، وبتتبدّل لوحدها بين الصبح والمسا', image: 'widget_preview_adhkar', shape: 340 / 170, add: () => pinHomeWidget('adhkar') },
  { title: 'آية', about: 'آية قصيرة بتتغيّر بعد كل صلاة', image: 'widget_preview_ayah', shape: 340 / 100, add: () => pinHomeWidget('ayah') },
  { title: 'المواسم الجاية', about: 'فاضل كام يوم على رمضان والعيد وباقي المواسم', image: 'widget_preview_seasons', shape: 260 / 170, add: () => pinHomeWidget('seasons') },
  { title: 'صيام التطوّع', about: 'أقرب يوم صيامه سنة', image: 'widget_preview_fast', shape: 1, add: () => pinHomeWidget('fast') },
  { title: 'الخمس صلوات بالعرض', about: 'مواقيت اليوم كلها جنب بعض', image: 'prayertimeswide_preview', shape: 680 / 300, add: () => askToPinPrayerWidget('PrayerTimesWide') },
  { title: 'الخمس صلوات بالطول', about: 'مواقيت اليوم كلها تحت بعض', image: 'prayertimestall_preview', shape: 360 / 500, add: () => askToPinPrayerWidget('PrayerTimesTall') },
  { title: 'الصلاة الجاية', about: 'الصلاة الجاية، وآخر حاجة سمعتها أو قريتها', image: 'prayer_preview', shape: 800 / 415, add: () => askToPinPrayerWidget() },
]

/** Every home screen widget the app has, to see and to add with a tap. */
export default function WidgetsScreen() {
  const { colors, radius } = useTokens()

  const add = async (w: Entry) => {
    if (await w.add()) return
    showAlert('ضيفها من الشاشة الرئيسية', 'موبايلك مش بيسمح للتطبيق يضيفها لوحده. اضغط ضغطة طويلة على الشاشة الرئيسية، واختار «ويدجت»، ودوّر على رفيق المسلم.')
  }

  return (
    <SettingsPage title="الويدجات" subtitle="اختار اللي يعجبك وحطه على شاشة الموبايل">
      {WIDGETS.map((w) => (
        <View key={w.image} style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
          <Image
            source={{ uri: w.image }}
            resizeMode="contain"
            style={[s.picture, { aspectRatio: w.shape, width: w.shape > 2.4 ? '100%' : undefined, height: w.shape > 2.4 ? undefined : w.shape < 0.9 ? 190 : 140 }]}
          />
          <View style={s.foot}>
            <View style={s.words}>
              <Text style={[s.title, { color: colors.textPrimary }]}>{w.title}</Text>
              <Text style={[s.about, { color: colors.textSecondary }]}>{w.about}</Text>
            </View>
            <PressableScale onPress={() => void add(w)} accessibilityLabel={`ضيف ويدجت ${w.title}`}>
              <View style={[s.add, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
                <Text style={[s.addText, { color: colors.textPrimary }]}>ضيف</Text>
              </View>
            </PressableScale>
          </View>
        </View>
      ))}
    </SettingsPage>
  )
}

const s = StyleSheet.create({
  card: { borderWidth: 1, padding: 14, marginBottom: 12, gap: 12 },
  picture: { alignSelf: 'center', maxWidth: '100%' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', textAlign: 'left' },
  about: { fontSize: 12, lineHeight: 19, marginTop: 2, textAlign: 'left' },
  add: { minHeight: 44, minWidth: 64, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  addText: { fontSize: 14, fontWeight: '700' },
})
