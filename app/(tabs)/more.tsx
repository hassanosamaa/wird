import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { type IconName } from '@/components/Icons'
import {
  Screen, ScreenHeader, ListRow, IconBadge, SectionHeading, Stagger,
} from '@/components/ui'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTokens } from '@/theme/ThemeProvider'

interface MoreItem {
  label: string
  desc: string
  icon: IconName
  route: string
  /** Tint override — gold for Quran-reading tools, primary elsewhere. */
  gold?: boolean
}

const GROUPS: { heading: string; items: MoreItem[] }[] = [
  {
    heading: 'القرآن الكريم',
    items: [
      { label: 'البحث في القرآن', desc: 'ابحث في كلمات القرآن الكريم', icon: 'search', route: '/quran/search', gold: true },
      { label: 'العلامات المرجعية', desc: 'الآيات المحفوظة وآخر موضع قراءة', icon: 'bookmark', route: '/quran/bookmarks', gold: true },
      { label: 'الختمة', desc: 'تقدّمك في المصحف وورد اليوم', icon: 'clock', route: '/quran/khatmah', gold: true },
      { label: 'التفاسير', desc: 'تفسير القرآن الكريم صوتيًا', icon: 'book', route: '/tafasir', gold: true },
    ],
  },
  {
    heading: 'العبادة',
    items: [
      { label: 'مواقيت الصلاة', desc: 'الصلاة القادمة ومواقيت يومك', icon: 'mosque', route: '/prayer' },
      { label: 'الأذكار', desc: 'أذكار الصباح والمساء والأوراد', icon: 'beads', route: '/azkar' },
    ],
  },
  {
    heading: 'المكتبة',
    items: [
      { label: 'المفضلة', desc: 'قراؤك وسورك المحفوظة', icon: 'heart', route: '/favorites' },
      { label: 'القنوات المباشرة', desc: 'بث قرآني مباشر على الهواء', icon: 'live', route: '/tv' },
      { label: 'الفيديوهات', desc: 'فيديوهات إسلامية', icon: 'radio', route: '/videos' },
      { label: 'التحميلات', desc: 'ملفاتك المحفوظة بدون إنترنت', icon: 'download', route: '/downloads' },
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
    <Screen>
      <ScreenHeader
        title="المزيد"
        onBack={false}
        right={<ThemeToggle size={42} />}
      />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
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
                      <IconBadge
                        icon={item.icon}
                        color={item.gold ? colors.secondary : colors.primary}
                      />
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
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  content: { paddingBottom: 140 },
  group: { paddingHorizontal: 16, gap: 10 },
  ayahWrap: { alignItems: 'center', marginTop: 36, paddingHorizontal: 32, gap: 6 },
  ayah: { textAlign: 'center', lineHeight: 32 },
  ayahRef: { fontSize: 11 },
})
