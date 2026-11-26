import React, { useEffect, useMemo, useState } from 'react'
import { confirmRemoveDownload } from '@/components/AppAlert'
import {
  ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { getReciters, type ApiMoshaf, type ApiReciter } from '@/api'
import { useSettings } from '@/store/settings'
import { usePlayer } from '@/contexts/PlayerContext'
import { useDownloads } from '@/store/downloads'
import { surahAudioItem } from '@/recitation'
import { canStoreFiles } from '@/services/storage'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { ReciterSheet } from '@/components/ReciterSheet'
import { resolveChoice, moshafHasSurah } from '@/components/ReciterPicker'

/**
 * The voice the teaching mode is read in.
 *
 * Al-Husary measured, in Hafs, which is the recitation people learn from
 * and the reason his name is the one asked for. It is used instead of the
 * published teaching mushafs because those answer every verse with a room
 * of children repeating it, and the reader learning on their own wants
 * their own voice in that gap.
 *
 * His recording carries ayah timings, which the silence after each verse
 * is measured from — without them there would be nothing to stop at.
 */
export const HUSARY = { reciterId: 118, moshafId: 118, name: 'محمود خليل الحصري' }

/**
 * The same reciter, mujawwad: slower, drawn out, every rule audible.
 *
 * It is a different recording and so a different set of ayah timings — see
 * the note in useSurahTimings about why the moshaf id is what looks them up.
 */
export const HUSARY_MUJAWWAD = { reciterId: 118, moshafId: 119, name: 'محمود خليل الحصري' }

export type ListenSource = 'muallim' | 'settings'

interface Props {
  visible: boolean
  surahId: number
  surahName: string
  onPick: (source: ListenSource) => void
  onClose: () => void
}

function toArabicPct(fraction: number) {
  return String(Math.round(fraction * 100)).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]) + '٪'
}

function formatBytes(bytes: number) {
  const mb = bytes / (1024 * 1024)
  const text = mb < 1
    ? Math.round(bytes / 1024) + ' كيلوبايت'
    : mb.toFixed(1) + ' ميجابايت'
  return text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Which recitation to play a surah in, and whether it is on the device.
 *
 * The reciter is chosen and saved from here rather than only in the settings.
 * Wanting a different voice is something that happens while reading a
 * particular verse, and so is wanting this surah saved for a journey — both
 * belong next to the surah they are about, not two screens away.
 */
export function ListenSourceSheet({
  visible, surahId, surahName, onPick, onClose,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const player = usePlayer()
  const {
    defaultReciterId, defaultMoshafId, setDefaultReciter, setDefaultMoshaf,
  } = useSettings()

  const [reciters, setReciters] = useState<ApiReciter[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [picking, setPicking] = useState(false)

  // Fetched when the sheet opens rather than with the screen: most times a
  // surah is read nobody asks to listen, and this is a network round trip.
  useEffect(() => {
    if (!visible || reciters.length || loading) return
    let alive = true
    setLoading(true)
    getReciters({ language: 'ar' })
      .then((list) => { if (alive) { setReciters(list); setFailed(false) } })
      .catch(() => { if (alive) setFailed(true) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [visible, reciters.length, loading])

  const chosen = useMemo(
    () => resolveChoice(reciters, defaultReciterId, defaultMoshafId),
    [reciters, defaultReciterId, defaultMoshafId]
  )

  /** The exact file that would play, and the one the download saves. */
  const item = useMemo(
    () => (chosen ? surahAudioItem(chosen.reciter, chosen.moshaf, surahId) : null),
    [chosen, surahId]
  )

  const hasSurah = chosen ? moshafHasSurah(chosen.moshaf, surahId) : false
  // Nothing can be saved in a browser, so the download is not offered there.
  const canStore = canStoreFiles()
  const saved = item ? player.downloaded.has(item.slug) : false
  const progress = item ? player.downloading.get(item.slug) : undefined
  const busy = progress != null
  // Straight from the store rather than the player, which carries whether a
  // file is saved but not how big it turned out to be.
  const savedItem = useDownloads((st) =>
    item ? st.items.find((x) => x.id === item.slug) : undefined
  )

  const choose = (reciter: ApiReciter, moshaf: ApiMoshaf) => {
    setDefaultReciter(Number(reciter.id))
    setDefaultMoshaf(Number(moshaf.id))
    setPicking(false)
  }

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <Pressable
          style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
          onPress={onClose}
        >
          <Pressable
            style={[
              s.sheet,
              {
                backgroundColor: colors.surfaceSolid,
                borderColor: colors.border,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                paddingBottom: insets.bottom + 14,
                ...shadows.lg,
              },
            ]}
            onPress={() => {}}
          >
            <View style={[s.grip, { backgroundColor: colors.border }]} />

            <View style={s.head}>
              <View
                style={[
                  s.headIcon,
                  { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
                ]}
              >
                <Icon name="headphones" size={18} color={colors.primary} />
              </View>
              <View style={s.headText}>
                <Text
                  style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
                >
                  استماع
                </Text>
                <Text style={[s.sub, { color: colors.textSecondary }]}>{surahName}</Text>
              </View>
            </View>

            <ScrollView
              style={s.body}
              contentContainerStyle={s.bodyContent}
              showsVerticalScrollIndicator={false}
            >
              <Option
                icon="school"
                title="مصحف المعلم"
                hint={`${HUSARY.name} — يقرأ الآية ثم يصمت بقدرها لتردّدها، ثم يكمل`}
                onPress={() => onPick('muallim')}
              />

              {/* ── the chosen voice ───────────────────────────────────────── */}
              <View
                style={[
                  s.block,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <PressableScale
                  onPress={() => chosen && hasSurah && onPick('settings')}
                  haptic="Light"
                  scaleTo={0.99}
                  disabled={!chosen || !hasSurah}
                >
                  <View style={[s.blockRow, { opacity: chosen && hasSurah ? 1 : 0.55 }]}>
                    <View
                      style={[
                        s.rowIcon,
                        {
                          borderRadius: radius.sm,
                          backgroundColor: alpha(colors.primary, 0.12),
                        },
                      ]}
                    >
                      <Icon name="mic" size={18} color={colors.primary} />
                    </View>

                    <View style={s.rowText}>
                      <Text style={[s.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {chosen ? chosen.reciter.name : 'تلاوة متصلة'}
                      </Text>
                      <Text style={[s.rowHint, { color: colors.textSecondary }]} numberOfLines={1}>
                        {loading
                          ? 'جارٍ تحميل قائمة القرّاء…'
                          : failed
                            ? 'تعذّر تحميل قائمة القرّاء'
                            : !chosen
                              ? 'لم تختر قارئًا بعد — اضغط «تغيير القارئ»'
                              : !hasSurah
                                ? 'هذه السورة غير متوفّرة بصوته'
                                : chosen.moshaf.name ?? 'الرواية الافتراضية'}
                      </Text>
                    </View>

                    {loading ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <View style={s.chevron}>
                        <Icon name="chevron" size={16} color={colors.textSecondary} />
                      </View>
                    )}
                  </View>
                </PressableScale>

                {/* Whether this surah, in this voice, is on the device. */}
                {chosen && hasSurah ? (
                  <View style={[s.status, { borderTopColor: colors.border }]}>
                    <Icon
                      name={saved ? 'check' : busy ? 'download' : 'wifi'}
                      size={13}
                      color={saved ? colors.secondary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        s.statusText,
                        { color: saved ? colors.secondary : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {busy
                        ? progress != null && progress >= 0
                          ? 'جارٍ التحميل ' +
                            String(Math.round(progress * 100))
                              .replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]) + '٪'
                          : 'جارٍ التحميل…'
                        : saved
                          ? 'محفوظة على جهازك' +
                            (savedItem?.size ? ' · ' + formatBytes(savedItem.size) : '') +
                            ' — تعمل بدون إنترنت'
                          : canStore
                            ? 'غير محفوظة — التشغيل يحتاج إنترنت'
                            : 'التحميل متاح في تطبيق الهاتف فقط'}
                    </Text>
                  </View>
                ) : null}

                {/* ── what you can do about it ───────────────────────────── */}
                <View style={[s.actions, { borderTopColor: colors.border }]}>
                  <SmallBtn
                    icon="mic"
                    label="تغيير القارئ"
                    onPress={() => setPicking(true)}
                    disabled={loading || failed}
                  />
                  {chosen && hasSurah && canStore ? (
                    saved ? (
                      <SmallBtn
                        icon="trash"
                        label="حذف التحميل"
                        onPress={() => item && confirmRemoveDownload(item.title, () => player.removeDownload(item.slug))}
                      />
                    ) : (
                      busy ? (
                        // Under way: the same button stops it.
                        <SmallBtn
                          icon="x"
                          label={progress != null && progress >= 0
                            ? `إيقاف التحميل ${toArabicPct(progress)}`
                            : 'إيقاف التحميل'}
                          onPress={() => { if (item) player.cancelDownload(item.slug) }}
                        />
                      ) : (
                        <SmallBtn
                          icon="download"
                          label="تحميل السورة"
                          tone="primary"
                          onPress={() => { if (item) void player.download(item) }}
                        />
                      )
                    )
                  ) : null}
                </View>
              </View>
            </ScrollView>

          </Pressable>
        </Pressable>
      </Modal>

      <ReciterSheet
        visible={picking}
        reciters={reciters}
        selectedReciterId={defaultReciterId}
        selectedMoshafId={defaultMoshafId}
        onChoose={choose}
        onClose={() => setPicking(false)}
      />
    </>
  )
}

function Option({
  icon, title, hint, onPress, disabled = false,
}: {
  icon: IconName
  title: string
  hint: string
  onPress: () => void
  disabled?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98} disabled={disabled}>
      <View
        style={[
          s.row,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <View
          style={[
            s.rowIcon,
            {
              borderRadius: radius.sm,
              backgroundColor: alpha(colors.primary, 0.12),
            },
          ]}
        >
          <Icon name={icon} size={18} color={colors.primary} />
        </View>
        <View style={s.rowText}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.rowHint, { color: colors.textSecondary }]}>{hint}</Text>
        </View>
        <View style={s.chevron}>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </View>
      </View>
    </PressableScale>
  )
}

function SmallBtn({
  icon, label, onPress, tone = 'normal', disabled = false,
}: {
  icon: IconName
  label: string
  onPress: () => void
  tone?: 'primary' | 'normal'
  disabled?: boolean
}) {
  const { colors, radius } = useTokens()
  const foreground = tone === 'primary' ? colors.textOnPrimary : colors.textSecondary
  return (
    <PressableScale
      onPress={onPress}
      haptic="Light"
      scaleTo={0.97}
      disabled={disabled}
      style={s.flex}
    >
      <View
        style={[
          s.smallBtn,
          {
            backgroundColor: tone === 'primary' ? colors.primary : 'transparent',
            borderColor: tone === 'primary' ? colors.primary : colors.border,
            borderRadius: radius.sm,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Icon name={icon} size={14} color={foreground} />
        <Text style={[s.smallBtnText, { color: foreground }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  // Capped with a scrolling middle, for the reason given in ReaderMenu: a
  // sheet taller than the screen does not overflow, it crushes its own rows.
  sheet: { maxHeight: '88%', padding: 16, paddingTop: 10, borderWidth, gap: 8 },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 8, paddingBottom: 2 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1 },
  title: { fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 2 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth,
  },
  rowIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowHint: { fontSize: 11, marginTop: 2, lineHeight: 15 },
  chevron: { transform: [{ rotate: '90deg' }] },

  block: { borderWidth, overflow: 'hidden' },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },

  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: borderWidth,
  },
  statusText: { fontSize: 11, flex: 1 },

  actions: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderTopWidth: borderWidth,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth,
    paddingVertical: 9,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700' },
})
