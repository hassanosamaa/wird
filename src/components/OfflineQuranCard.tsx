import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SurfaceCard } from '@/components/ui'
import { useOfflineQuran } from '@/store/offlineQuran'
import { APPROX_TOTAL_BYTES, PARTS } from '@/services/offlineQuran'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { SIMPLE_APPROX_BYTES } from '@/services/simpleTafsir'

function toArabicNum(value: string | number) {
  return String(value).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function formatBytes(bytes: number) {
  if (bytes <= 0) return '٠'
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return toArabicNum(Math.round(bytes / 1024)) + ' كيلوبايت'
  return toArabicNum(mb.toFixed(1)) + ' ميجابايت'
}

function formatDate(at: number) {
  try {
    return new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long' }).format(new Date(at))
  } catch {
    return ''
  }
}

/**
 * Downloading the whole Quran for reading with no connection.
 *
 * One button, because there is one useful answer. Splitting it into the text
 * and the tafsir would mean asking two questions whose only honest answer is
 * yes — the point of taking it offline is that nothing is missing when you
 * open it on a plane.
 */
export function OfflineQuranCard() {
  const { colors, radius, typography } = useTokens()
  const { status, progress, label, bytes, savedAt, error, refresh, start, cancel, remove } =
    useOfflineQuran()

  // The device, not this store, knows what is here; ask it on the way in.
  useEffect(() => { refresh() }, [refresh])

  const confirmRemove = () => {
    showAlert(
      'حذف النسخة المحفوظة؟',
      'المصحف والتفسيرين هيرجعوا يحتاجوا نت. تقدر تنزّلهم تاني في أي وقت.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: remove },
      ]
    )
  }

  const downloading = status === 'downloading'
  // A browser has no app storage at all, so there is nothing to offer.
  const canStore = canStoreFiles()

  return (
    <SurfaceCard padding={16}>
      <View style={s.head}>
        <View
          style={[
            s.badge,
            {
              borderRadius: radius.md,
              backgroundColor: alpha(
                status === 'ready' ? colors.secondary : colors.primary,
                0.12
              ),
            },
          ]}
        >
          <Icon
            name={status === 'ready' ? 'check' : 'download'}
            size={19}
            color={status === 'ready' ? colors.secondary : colors.primary}
          />
        </View>

        <View style={s.flex}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.body }]}
          >
            المصحف كاملاً بدون إنترنت
          </Text>
          <Text style={[s.desc, { color: colors.textSecondary }]}>
            {status === 'ready'
              ? 'جاهز — ' + formatBytes(bytes) +
                (savedAt ? ' · نُزّل في ' + formatDate(savedAt) : '')
              : 'النص والتفسير الميسّر والتفسير المبسّط · نحو ' + formatBytes(APPROX_TOTAL_BYTES + SIMPLE_APPROX_BYTES)}
          </Text>
        </View>
      </View>

      {/* What is actually included, so the size is not a mystery. */}
      {status !== 'ready' && !downloading ? (
        <View style={s.parts}>
          {[...PARTS.map((p) => p.label), 'التفسير المبسّط'].map((label) => (
            <View key={label} style={s.part}>
              <View style={[s.dot, { backgroundColor: colors.secondary }]} />
              <Text style={[s.partText, { color: colors.textSecondary }]}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {downloading ? (
        <View style={s.progressWrap}>
          <View style={[s.track, { backgroundColor: colors.separator }]}>
            <View
              style={[
                s.fill,
                {
                  width: `${Math.round(progress * 100)}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
          <View style={s.progressRow}>
            <Text style={[s.desc, { color: colors.textSecondary }]}>
              {label || 'جارٍ التنزيل'}
            </Text>
            <View style={s.flex} />
            <Text style={[s.percent, { color: colors.primary }]}>
              {toArabicNum(Math.round(progress * 100))}٪
            </Text>
          </View>
        </View>
      ) : null}

      {error ? (
        <Text style={[s.error, { color: colors.error }]}>{error}</Text>
      ) : null}

      {!canStore ? (
        <Text style={[s.note, { color: colors.textSecondary }]}>
          {NO_STORAGE_REASON}
        </Text>
      ) : null}

      <View style={s.actions}>
        {!canStore ? null : downloading ? (
          <Action label="إيقاف" icon="x" onPress={cancel} />
        ) : status === 'ready' ? (
          /* Only a way out. There is no "update" alongside it because a new
             download starts by clearing the old one, and the text of the
             Quran is not something that changes — an update button would
             only ever risk the copy already working. */
          <Action label="حذف النسخة" icon="trash" onPress={confirmRemove} tone="quiet" />
        ) : (
          <Action label="تنزيل المصحف" icon="download" onPress={start} tone="primary" />
        )}
      </View>

      {status === 'ready' ? (
        <Text style={[s.note, { color: colors.textSecondary }]}>
          القراءة والبحث والتفسيرين (الميسّر والمبسّط) شغّالين دلوقتي من غير نت — وألوان التجويد جوه التطبيق أصلًا —
          اختار التفسير اللي يريحك من ⚙ جوه المصحف. تلاوة الصوت محتاجة نت إلا لو
          نزّلتها من صفحة القارئ.
        </Text>
      ) : null}

    </SurfaceCard>
  )
}

function Action({
  label, icon, onPress, tone = 'normal',
}: {
  label: string
  icon: React.ComponentProps<typeof Icon>['name']
  onPress: () => void
  tone?: 'primary' | 'normal' | 'quiet'
}) {
  const { colors, radius } = useTokens()
  const background =
    tone === 'primary' ? colors.primary
      : tone === 'quiet' ? 'transparent'
        : colors.surface
  const foreground = tone === 'primary' ? colors.textOnPrimary : colors.textSecondary

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97} style={s.flex}>
      <View
        style={[
          s.action,
          {
            backgroundColor: background,
            borderColor: tone === 'primary' ? colors.primary : colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <Icon name={icon} size={15} color={foreground} />
        <Text style={[s.actionText, { color: foreground }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  badge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700', textAlign: 'left' },
  desc: { fontSize: 11, marginTop: 3, textAlign: 'left' },

  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 },
  part: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  partText: { fontSize: 11 },

  progressWrap: { marginTop: 14 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  percent: { fontSize: 12, fontWeight: '800' },

  error: { fontSize: 11, marginTop: 10, textAlign: 'left' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    paddingVertical: 11,
  },
  actionText: { fontSize: 13, fontWeight: '700' },

  note: { fontSize: 11, marginTop: 11, lineHeight: 17, textAlign: 'left' },
})
