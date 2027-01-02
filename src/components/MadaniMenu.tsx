import React from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  LinkRow, menuStyles as s, OptionRow, RowIcon, SizeButton,
} from '@/components/ReaderMenu'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  visible: boolean
  onClose: () => void
  /** The letters' size, as a multiple of the one the print's own lines take. */
  scale: number
  minScale: number
  maxScale: number
  onScale: (next: number) => void
  memorizeMode: boolean
  onMemorizeMode: (next: boolean) => void
  tajweed: boolean
  onTajweed: (next: boolean) => void
  onTajweedLegend: () => void
  onTest: () => void
  onMushafStyle: () => void
  onListenSurah: () => void
  onFocusMode: () => void
}

/** The reading options of the Madani mushaf, in the same sheet as the other one's. */
export function MadaniMenu({
  visible, onClose, scale, minScale, maxScale, onScale,
  memorizeMode, onMemorizeMode, tajweed, onTajweed, onTajweedLegend,
  onTest, onMushafStyle, onListenSurah, onFocusMode,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const step = (by: number) =>
    onScale(Math.max(minScale, Math.min(maxScale, Math.round((scale + by) * 10) / 10)))

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]} onPress={onClose}>
        <Pressable
          style={[s.sheet, {
            backgroundColor: colors.surfaceSolid,
            borderColor: colors.border,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            paddingBottom: insets.bottom + 14,
            ...shadows.lg,
          }]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <View style={s.head}>
            <View style={[s.headIcon, { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md }]}>
              <Icon name="options" size={18} color={colors.primary} />
            </View>
            <View style={s.headText}>
              <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}>خيارات القراءة</Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>مصحف المدينة</Text>
            </View>
          </View>

          <ScrollView style={s.body} contentContainerStyle={s.bodyContent} showsVerticalScrollIndicator={false}>
            <LinkRow
              icon="headphones"
              title="اسمع السورة كلها"
              hint="آية آية بصوت القارئ اللي تختاره، والصفحة بتتقلب معاه"
              onPress={onListenSurah}
            />
            <LinkRow
              icon="mushaf"
              title="شكل المصحف"
              hint="المصحف ده، أو مصحف التطبيق اللي خطه بيكبر ويصغر"
              onPress={onMushafStyle}
            />

            <View style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
              <RowIcon icon="textSize" active={scale > minScale} />
              <View style={s.rowText}>
                <Text style={[s.rowTitle, { color: colors.textPrimary }]}>حجم الخط</Text>
                <Text style={[s.rowHint, { color: colors.textSecondary }]}>
                  {scale > minScale
                    ? `الآن ${toArabicNum(Math.round(scale * 100))}٪ — السطور متوزّعة من جديد، واسحب لتحت تكمّل الصفحة`
                    : 'الآن زي المطبوع — كبّره من هنا أو بصباعين على الصفحة'}
                </Text>
              </View>
              <View style={s.steppers}>
                <SizeButton label="أ−" disabled={scale <= minScale} onPress={() => step(-0.1)} />
                <SizeButton label="أ+" disabled={scale >= maxScale} onPress={() => step(0.1)} />
              </View>
            </View>

            <OptionRow
              icon="palette"
              title="التجويد بالألوان"
              hint={tajweed && memorizeMode
                ? 'الألوان هترجع أول ما تقفل وضع الحفظ'
                : 'طبعة المصحف الملوّنة: صفحاتها بتنزل لوحدها، وسطورها ممكن تختلف شوية'}
              active={tajweed}
              onPress={() => onTajweed(!tajweed)}
            />
            {tajweed ? (
              <LinkRow
                icon="bulb"
                title="شرح الألوان"
                hint="كل لون في الصفحة معناه إيه وتقراه إزاي"
                onPress={onTajweedLegend}
              />
            ) : null}

            <OptionRow
              icon="school"
              title="وضع الحفظ"
              hint="يُخفي الآيات واكشفها واحدة واحدة"
              active={memorizeMode}
              onPress={() => onMemorizeMode(!memorizeMode)}
            />
            <LinkRow
              icon="read"
              title="اختبر نفسك"
              hint="على جزء أو حزب أو ربع — آيات أو كلمات أو تجويد أو تفسير"
              onPress={onTest}
            />
            <OptionRow
              icon="expand"
              title="وضع التركيز"
              hint="اقرأ بملء الشاشة بلا أي أزرار"
              active={false}
              onPress={onFocusMode}
            />
          </ScrollView>

          <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97}>
            <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="check" size={16} color={colors.textOnPrimary} />
              <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}
