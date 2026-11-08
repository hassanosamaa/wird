import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { getReciters, parseSurahList, type ApiMoshaf, type ApiReciter } from '@/api'
import { useSettings } from '@/store/settings'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ReciterSheet } from '@/components/ReciterSheet'
import { SurfaceCard } from '@/components/ui'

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

export function ReciterPicker() {
  const { colors, radius, typography } = useTokens()
  const {
    defaultReciterId, defaultMoshafId, setDefaultReciter, setDefaultMoshaf,
  } = useSettings()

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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  badge: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  label: { fontWeight: '600' },
  desc: { fontSize: 12, marginTop: 2 },
})
