import React from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { useRouter } from 'expo-router'
import { useQuranStore, type QuranBookmark } from '@/store/quran'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SurfaceCard, IconBadge, EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function formatDate(ts: number) {
  const d = new Date(ts)
  return toArabicNum(d.getDate()) + '/' + toArabicNum(d.getMonth() + 1) + '/' + toArabicNum(d.getFullYear())
}

export default function QuranBookmarksScreen() {
  const router = useRouter()
  const { colors, radius, typography } = useTokens()
  const { bookmarks, removeBookmark, lastRead } = useQuranStore()

  const handleDelete = (b: QuranBookmark) => {
    showAlert(
      'حذف العلامة',
      'هل تريد حذف العلامة عند ' + b.surahName + ' — آية ' + b.ayahNum + '؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => removeBookmark(b.surahId, b.ayahNum),
        },
      ],
    )
  }

  const renderItem = ({ item, index }: { item: QuranBookmark; index: number }) => (
    <Stagger index={index}>
      <PressableScale
        onPress={() => router.push(`/quran/${item.surahId}?ayah=${item.ayahNum}` as any)}
        haptic="Light"
        scaleTo={0.98}
      >
        <SurfaceCard padding={16}>
          <View style={s.rowHead}>
            <PressableScale onPress={() => handleDelete(item)} haptic="Medium" scaleTo={0.85}>
              <View
                style={[
                  s.deleteBtn,
                  {
                    borderRadius: radius.sm,
                    backgroundColor: alpha(colors.error, 0.1),
                  },
                ]}
              >
                <Icon name="trash" size={15} color={colors.error} />
              </View>
            </PressableScale>

            <View style={s.flex} />

            <Text style={[s.ayahNum, { color: colors.textSecondary }]}>
              آية {toArabicNum(item.ayahNum)}
            </Text>
            <Text style={[s.surahName, { color: colors.secondary }]}>
              {item.surahName}
            </Text>
            <Icon name="bookmark" size={16} color={colors.secondary} />
          </View>

          <Text
            style={[
              s.ayahText,
              {
                color: colors.quranText,
                fontSize: typography.quranDefault - 4,
                lineHeight: (typography.quranDefault - 4) * typography.lineHeightArabic,
              },
            ]}
            numberOfLines={3}
          >
            {item.ayahText}
          </Text>

          <Text style={[s.date, { color: colors.textSecondary }]}>
            {formatDate(item.savedAt)}
          </Text>
        </SurfaceCard>
      </PressableScale>
    </Stagger>
  )

  return (
    <Screen pattern="arabesque">
      <ScreenHeader
        title="العلامات المرجعية"
        subtitle={
          bookmarks.length ? toArabicNum(bookmarks.length) + ' علامة محفوظة' : undefined
        }
      />

      <FlatList
        data={bookmarks}
        keyExtractor={(item) => `${item.surahId}-${item.ayahNum}`}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          lastRead ? (
            <PressableScale
              onPress={() => router.push(`/quran/${lastRead.surahId}?ayah=${lastRead.ayahNum}` as any)}
              haptic="Light"
              scaleTo={0.98}
              style={s.lastRead}
            >
              <SurfaceCard tone>
                <View style={s.lastReadRow}>
                  <IconBadge icon="clock" size={40} />
                  <View style={s.flex}>
                    <Text style={[s.lastReadLabel, { color: colors.textSecondary }]}>
                      آخر موضع قراءة
                    </Text>
                    <Text style={[s.lastReadSurah, { color: colors.primary }]}>
                      {lastRead.surahName} — آية {toArabicNum(lastRead.ayahNum)}
                    </Text>
                  </View>
                  <Icon name="arrow" size={15} color={colors.primary} />
                </View>
              </SurfaceCard>
            </PressableScale>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            icon="bookmark"
            title="لا توجد علامات مرجعية"
            hint="اضغط مطولًا على أي آية أثناء القراءة لإضافة علامة."
          />
        }
      />
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  flex: { flex: 1 },
  lastRead: { marginBottom: 12 },
  lastReadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lastReadLabel: { fontSize: 11, textAlign: 'start' },
  lastReadSurah: { fontSize: 14, fontWeight: '700', textAlign: 'start', marginTop: 2 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  deleteBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ayahNum: { fontSize: 11 },
  surahName: { fontSize: 14, fontWeight: '700' },
  ayahText: { textAlign: 'start' },
  date: { fontSize: 10, textAlign: 'start', marginTop: 10 },
})
