import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { CoverScrollPage } from '@/components/CoverPage'
import { useRouter } from 'expo-router'
import { type IconName } from '@/components/Icons'
import {
  ListRow, IconBadge, SectionHeading, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'

interface MoreItem {
  label: string
  desc: string
  icon: IconName
  route: string
}

const GROUPS: { heading: string; items: MoreItem[] }[] = [
  {
    heading: 'محتاج حاجة؟',
    items: [
      { label: 'اسأل رفيقك', desc: 'احكي أو اسأل، والإجابة من كتب التطبيق من غير نت', icon: 'bulb', route: '/chat' },
    ],
  },
  {
    heading: 'القرآن الكريم',
    items: [
      { label: 'البحث في القرآن', desc: 'ابحث في كلمات القرآن الكريم', icon: 'search', route: '/quran/search' },
      { label: 'العلامات المرجعية', desc: 'الآيات المحفوظة وآخر موضع قراءة', icon: 'bookmark', route: '/quran/bookmarks' },
      { label: 'الختمة', desc: 'تقدّمك في المصحف وورد اليوم', icon: 'quranWird', route: '/quran/khatmah' },
      { label: 'التفاسير', desc: 'تفسير القرآن الكريم صوتيًا', icon: 'tafsir', route: '/tafasir' },
    ],
  },
  {
    heading: 'العبادة',
    items: [
      { label: 'محفظتي', desc: 'رصيدك ونقاطك وجوايزك الأسبوعية', icon: 'trophy', route: '/wallet' },
      { label: 'أوسمتي', desc: 'الأوسمة اللي كسبتها', icon: 'medal', route: '/medals' },
      { label: 'اعمل وردك', desc: 'اختار وردك اليومي من التطبيق أو من عندك', icon: 'check', route: '/wird/build' },
      { label: 'إحصاءاتك', desc: 'ما مضى من أيامك، شهرًا شهرًا', icon: 'school', route: '/stats' },
      { label: 'تأمّل', desc: 'آيةٌ لحالك، وذِكرٌ معها', icon: 'read', route: '/reflect' },
      { label: 'مواقيت الصلاة', desc: 'الصلاة القادمة ومواقيت يومك', icon: 'prayers', route: '/prayer' },
      { label: 'الأذكار', desc: 'أذكار الصباح والمساء والأوراد', icon: 'adhkarMorning', route: '/azkar' },
      { label: 'السبحة', desc: 'عدّ تسبيحك بالعدد الذي تريده', icon: 'beads', route: '/tasbih' },
      { label: 'الأدعية', desc: 'كل موضع من حصن المسلم', icon: 'beads', route: '/duas' },
    ],
  },
  {
    heading: 'العلم',
    items: [
      { label: 'الأربعون النووية', desc: 'الأحاديث الأربعون وشرحها', icon: 'book', route: '/hadith' },
      { label: 'أسماء الله الحسنى', desc: 'التسعة والتسعون، بمعانيها', icon: 'sun', route: '/names' },
      { label: 'رياض الصالحين', desc: 'كتاب الإمام النووي، كل أبوابه مفتوحة', icon: 'book', route: '/riyad' },
      { label: 'كتابي', desc: 'كتاب تختاره بنفسك، كل أبوابه مفتوحة', icon: 'book', route: '/mybook' },
      { label: 'سلّم العلم', desc: 'مسابقة معلومات دينية، أصعب كلما ارتقيت', icon: 'trophy', route: '/trivia' },
    ],
  },
  {
    heading: 'المكتبة',
    items: [
      { label: 'المفضلة', desc: 'آياتك ونصوصك وقراؤك وسورك المحفوظة', icon: 'favorite', route: '/favorites' },
      { label: 'القنوات المباشرة', desc: 'بث قرآني مباشر على الهواء', icon: 'liveTv', route: '/tv' },
      { label: 'الفيديوهات', desc: 'فيديوهات إسلامية', icon: 'radio', route: '/videos' },
    ],
  },
  {
    heading: 'التطبيق',
    items: [
      { label: 'الإعدادات', desc: 'المظهر واللغة والتفضيلات', icon: 'settings', route: '/settings' },
    ],
  },
]

export default function MoreScreen() {
  const router = useRouter()
  const { colors, typography } = useTokens()

  let itemIndex = 0

  return (
    <CoverScrollPage title="المزيد" meta="كل أقسام التطبيق في مكان واحد">
      <View style={s.content}>
        {GROUPS.map((group) => (
          <View key={group.heading}>
            <SectionHeading title={group.heading} />
            <View style={s.group}>
              {group.items.map((item) => (
                <Stagger key={item.label} index={itemIndex++}>
                  <ListRow
                    title={item.label}
                    subtitle={item.desc}
                    leading={
<IconBadge icon={item.icon} />
                    }
                    onPress={() => router.push(item.route as any)}
                  />
                </Stagger>
              ))}
            </View>
          </View>
        ))}

        <View style={s.ayahWrap}>
          <Text
            style={[
              s.ayah,
              { color: colors.quranText, fontSize: typography.bodyLarge },
            ]}
          >
            ﴿ إِنَّمَا يَخْشَى اللَّهَ مِنْ عِبَادِهِ الْعُلَمَاءُ ﴾
          </Text>
          <Text style={[s.ayahRef, { color: colors.textSecondary }]}>
            فاطر · ٢٨
          </Text>
        </View>
      </View>
    </CoverScrollPage>
  )
}

const s = StyleSheet.create({
  content: { paddingBottom: 24 },
  group: { gap: 10 },
  ayahWrap: { alignItems: 'center', marginTop: 36, paddingHorizontal: 32, gap: 6 },
  ayah: { textAlign: 'center', lineHeight: 32 },
  ayahRef: { fontSize: 11 },
})
