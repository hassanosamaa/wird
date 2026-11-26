import React, {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { getReciters, parseSurahList, type ApiMoshaf, type ApiReciter } from '@/api'
import { useSettings } from '@/store/settings'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ReciterSheet } from '@/components/ReciterSheet'
import { SurfaceCard } from '@/components/ui'
import { usePlayer } from '@/contexts/PlayerContext'
import { surahAudioItem } from '@/recitation'
import { useDownloads } from '@/store/downloads'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** A reciter paired with one of their recordings. */
export interface ReciterChoice {
  reciter: ApiReciter
  moshaf: ApiMoshaf
}

/**
 * Finds the stored reciter and recording in a fetched list.
 *
 * Falls back to the reciter's first recording when the stored one is gone,
 * which happens as the catalogue changes, so a saved choice degrades to the
 * same voice rather than to nothing.
 */
export function resolveChoice(
  reciters: ApiReciter[],
  reciterId: number | null,
  moshafId: number | null
): ReciterChoice | null {
  if (reciterId == null) return null
  const reciter = reciters.find((r) => Number(r.id) === reciterId)
  if (!reciter?.moshaf?.length) return null
  const moshaf =
    reciter.moshaf.find((m) => Number(m.id) === moshafId) ?? reciter.moshaf[0]
  return moshaf ? { reciter, moshaf } : null
}

/** Whether a recording actually contains a given surah. */
export function moshafHasSurah(moshaf: ApiMoshaf, surahId: number): boolean {
  const list = parseSurahList(moshaf.surah_list)
  return list.length === 0 || list.includes(surahId)
}

/**
 * Every surah this recording actually has, in order.
 *
 * The catalogue leaves `surah_list` empty for a recording that covers the
 * whole Quran rather than spelling out all hundred and fourteen, so an empty
 * list means everything, not nothing.
 */
export function surahsOf(moshaf: ApiMoshaf): number[] {
  const list = parseSurahList(moshaf.surah_list)
  return list.length ? list : Array.from({ length: 114 }, (_, i) => i + 1)
}

export function ReciterPicker() {
  const { colors, radius, typography } = useTokens()
  const {
    defaultReciterId, defaultMoshafId, setDefaultReciter, setDefaultMoshaf,
  } = useSettings()
  const player = usePlayer()
  const downloadedItems = useDownloads((s) => s.items)

  const [reciters, setReciters] = useState<ApiReciter[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    getReciters({ language: 'ar' })
      .then((list) => { if (alive) { setReciters(list); setFailed(false) } })
      .catch(() => { if (alive) setFailed(true) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const chosen = useMemo(
    () => resolveChoice(reciters, defaultReciterId, defaultMoshafId),
    [reciters, defaultReciterId, defaultMoshafId]
  )

  const choose = useCallback((reciter: ApiReciter, moshaf: ApiMoshaf) => {
    setDefaultReciter(Number(reciter.id))
    setDefaultMoshaf(Number(moshaf.id))
    setOpen(false)
  }, [setDefaultReciter, setDefaultMoshaf])

  // ── Taking the whole recitation offline ───────────────────────────────────

  const allIds = useMemo(() => (chosen ? surahsOf(chosen.moshaf) : []), [chosen])

  /**
   * How many of this recording's surahs are already on the device.
   *
   * Read back from the slugs `surahAudioItem` gives them, against the store
   * already kept for every other download in the app — not a filesystem
   * check, so switching reciters in this screen costs nothing.
   */
  const savedCount = useMemo(() => {
    if (!chosen) return 0
    const prefix = `r${chosen.reciter.id}-m${chosen.moshaf.id}-s`
    const slugs = new Set(downloadedItems.map((d) => d.id))
    return allIds.filter((id) => slugs.has(prefix + id)).length
  }, [chosen, allIds, downloadedItems])

  const [bulk, setBulk] = useState<{ done: number; total: number; title: string } | null>(null)
  const cancelRef = useRef(false)
  const bulkSlugRef = useRef<string | null>(null)

  const runBulkDownload = useCallback(async () => {
    if (!chosen) return
    cancelRef.current = false
    const ids = allIds
    setBulk({ done: 0, total: ids.length, title: '' })

    for (let i = 0; i < ids.length; i++) {
      if (cancelRef.current) break
      const item = surahAudioItem(chosen.reciter, chosen.moshaf, ids[i])
      setBulk({ done: i, total: ids.length, title: item.title })
      bulkSlugRef.current = item.slug
      // Already on disk is skipped inside `download` itself, which is what
      // lets stopping partway through and pressing the button again simply
      // carry on rather than starting over.
      await player.download(item)
    }
    setBulk(null)
  }, [chosen, allIds, player])

  const confirmBulkDownload = useCallback(() => {
    if (!chosen) return
    showAlert(
      `تحميل ${toArabicNum(allIds.length)} سورة؟`,
      'الاستماع بدون إنترنت لاحقًا يحتاج تنزيل كل سورة مرة، وده بياخد وقت ومساحة كبيرة على الأغلب أكتر من نص جيجا. يُفضَّل أن تكون على واي فاي.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تحميل', onPress: () => { void runBulkDownload() } },
      ]
    )
  }, [chosen, allIds, runBulkDownload])

  const cancelBulkDownload = useCallback(() => {
    cancelRef.current = true
    // Stop the file in flight too, not only the ones after it.
    if (bulkSlugRef.current) player.cancelDownload(bulkSlugRef.current)
  }, [player])

  const confirmRemoveAll = useCallback(() => {
    if (!chosen) return
    showAlert(
      'حذف كل سور هذا القارئ؟',
      'هتحتاج اتصال بالإنترنت تاني عشان تسمعها، أو تنزّلها من هنا مرة ثانية.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => {
            // `removeDownload` takes the file off disk as well as off the
            // list; dropping only the list entry here would have orphaned
            // the audio itself on every device that had it.
            const prefix = `r${chosen.reciter.id}-m${chosen.moshaf.id}-s`
            for (const d of downloadedItems) {
              if (d.id.startsWith(prefix)) player.removeDownload(d.id)
            }
          },
        },
      ]
    )
  }, [chosen, downloadedItems])

  return (
    <>
      <SurfaceCard padding={0}>
        <PressableScale
          onPress={() => setOpen(true)}
          haptic="Light"
          scaleTo={0.98}
          disabled={loading || failed}
        >
          <View style={s.row}>
            <View
              style={[
                s.badge,
                { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
              ]}
            >
              <Icon name="mic" size={18} color={colors.primary} />
            </View>

            <View style={s.flex}>
              <Text
                style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}
                numberOfLines={1}
              >
                {chosen ? chosen.reciter.name : 'لم يتم اختيار قارئ'}
              </Text>
              <Text style={[s.desc, { color: colors.textSecondary }]} numberOfLines={1}>
                {failed
                  ? 'تعذّر تحميل قائمة القرّاء'
                  : loading
                    ? 'جارٍ التحميل…'
                    : chosen
                      ? chosen.moshaf.name ?? 'الرواية الافتراضية'
                      : 'يُستخدم عند تشغيل آية من المصحف'}
              </Text>
            </View>

            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Icon name="chevron" size={16} color={colors.textSecondary} />
            )}
          </View>
        </PressableScale>
      </SurfaceCard>

      {/*
        All of it, for listening later with no signal.
       *
       * Only once a reciter is actually chosen — before that there is
       * nothing named yet to offer a hundred and fourteen files of.
       */}
      {chosen ? (
        <SurfaceCard padding={14} style={s.bulk}>
          <View style={s.bulkHead}>
            <View
              style={[
                s.badge,
                {
                  borderRadius: radius.md,
                  backgroundColor: alpha(
                    savedCount === allIds.length ? colors.secondary : colors.primary,
                    0.12
                  ),
                },
              ]}
            >
              <Icon
                name={savedCount === allIds.length ? 'check' : 'download'}
                size={18}
                color={savedCount === allIds.length ? colors.secondary : colors.primary}
              />
            </View>
            <View style={s.flex}>
              <Text
                style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}
                numberOfLines={1}
              >
                سور {chosen.reciter.name} بدون إنترنت
              </Text>
              <Text style={[s.desc, { color: colors.textSecondary }]} numberOfLines={1}>
                {bulk
                  ? bulk.title || 'جارٍ التحميل…'
                  : savedCount === 0
                    ? `${toArabicNum(allIds.length)} سورة متاحة للتحميل`
                    : savedCount === allIds.length
                      ? `كل السور (${toArabicNum(allIds.length)}) محفوظة`
                      : `${toArabicNum(savedCount)} من ${toArabicNum(allIds.length)} محفوظة`}
              </Text>
            </View>
          </View>

          {bulk ? (
            <View style={s.progressWrap}>
              <View style={[s.track, { backgroundColor: colors.separator }]}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${Math.round((bulk.done / Math.max(1, bulk.total)) * 100)}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
              <View style={s.progressRow}>
                <Text style={[s.desc, { color: colors.textSecondary }]}>
                  {toArabicNum(bulk.done)} من {toArabicNum(bulk.total)}
                </Text>
                <View style={s.flex} />
                <PressableScale onPress={cancelBulkDownload} haptic="Light" scaleTo={0.95}>
                  <Text style={[s.stop, { color: colors.error }]}>إيقاف</Text>
                </PressableScale>
              </View>
            </View>
          ) : (
            <View style={s.actions}>
              {savedCount > 0 ? (
                <PressableScale onPress={confirmRemoveAll} haptic="Light" scaleTo={0.97} style={s.flex}>
                  <View
                    style={[
                      s.action,
                      { borderColor: colors.border, borderRadius: radius.md },
                    ]}
                  >
                    <Icon name="trash" size={14} color={colors.textSecondary} />
                    <Text style={[s.actionText, { color: colors.textSecondary }]}>
                      حذف المحفوظ
                    </Text>
                  </View>
                </PressableScale>
              ) : null}
              {savedCount < allIds.length ? (
                <PressableScale
                  onPress={confirmBulkDownload}
                  haptic="Light"
                  scaleTo={0.97}
                  style={s.flex}
                >
                  <View
                    style={[
                      s.action,
                      {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <Icon name="download" size={14} color={colors.textOnPrimary} />
                    <Text style={[s.actionText, { color: colors.textOnPrimary }]}>
                      {savedCount > 0 ? 'تحميل الباقي' : 'تحميل الكل'}
                    </Text>
                  </View>
                </PressableScale>
              ) : null}
            </View>
          )}
        </SurfaceCard>
      ) : null}

      <ReciterSheet
        visible={open}
        reciters={reciters}
        selectedReciterId={defaultReciterId}
        selectedMoshafId={defaultMoshafId}
        onChoose={choose}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  badge: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '600' },
  desc: { fontSize: 12, marginTop: 2 },

  bulk: { marginTop: 10 },
  bulkHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  progressWrap: { marginTop: 12 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  stop: { fontSize: 12, fontWeight: '700' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 10,
  },
  actionText: { fontSize: 12, fontWeight: '700' },
})
