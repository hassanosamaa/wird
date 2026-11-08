import React, { useMemo, useState } from 'react'
import { FlatList, Modal, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { ApiMoshaf, ApiReciter } from '@/api'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SearchField, EmptyState } from '@/components/ui'
import { normalizeAr } from '@/data'

interface Props {
  visible: boolean
  reciters: ApiReciter[]
  selectedReciterId: number | null
  selectedMoshafId: number | null
  onChoose: (reciter: ApiReciter, moshaf: ApiMoshaf) => void
  onClose: () => void
}

/**
 * The list of reciters, searchable, grouped by sheikh.
 *
 * Lifted out of the settings card so the reader can offer the same list. A
 * reciter is chosen while reading far more often than while in the settings —
 * it is the verse in front of you that makes you want a different voice — and
 * sending someone to another screen to answer that loses their place.
 */
export function ReciterSheet({
  visible, reciters, selectedReciterId, selectedMoshafId, onChoose, onClose,
}: Props) {
  const { colors, radius, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = normalizeAr(query.trim())
    const withAudio = reciters.filter((r) => r.moshaf?.length)
    if (!q) return withAudio
    return withAudio.filter((r) => normalizeAr(r.name ?? '').includes(q))
  }, [reciters, query])

  const close = () => {
    setQuery('')
    onClose()
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
    >
      <View style={[s.sheet, { backgroundColor: colors.bgFrom, paddingTop: insets.top + 8 }]}>
        <View style={s.sheetHead}>
          <Text style={[s.sheetTitle, { color: colors.textPrimary, fontSize: typography.title }]}>
            اختر القارئ
          </Text>
          <PressableScale onPress={close} haptic="Light" scaleTo={0.9}>
            <View
              style={[
                s.closeBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Icon name="x" size={16} color={colors.textPrimary} />
            </View>
          </PressableScale>
        </View>

        <View style={s.searchWrap}>
          <SearchField value={query} onChangeText={setQuery} placeholder="ابحث باسم القارئ" />
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[s.list, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState icon="search" title="لا توجد نتائج" hint="جرّب اسمًا آخر" />
          }
          renderItem={({ item }) => (
            <ReciterRow
              reciter={item}
              selectedReciterId={selectedReciterId}
              selectedMoshafId={selectedMoshafId}
              onChoose={(reciter, moshaf) => {
                setQuery('')
                onChoose(reciter, moshaf)
              }}
            />
          )}
        />
      </View>
    </Modal>
  )
}

/**
 * One reciter and their recordings. A reciter with a single recording is one
 * tap; several are listed so the riwaya can be picked explicitly.
 */
function ReciterRow({
  reciter, selectedReciterId, selectedMoshafId, onChoose,
}: {
  reciter: ApiReciter
  selectedReciterId: number | null
  selectedMoshafId: number | null
  onChoose: (reciter: ApiReciter, moshaf: ApiMoshaf) => void
}) {
  const { colors, radius } = useTokens()
  const moshafs = reciter.moshaf ?? []
  const isReciterSelected = Number(reciter.id) === selectedReciterId

  return (
    <View style={s.group}>
      <Text style={[s.groupTitle, { color: colors.textPrimary }]} numberOfLines={1}>
        {reciter.name}
      </Text>

      {moshafs.map((m) => {
        const active = isReciterSelected && Number(m.id) === selectedMoshafId
        return (
          <PressableScale
            key={String(m.id)}
            onPress={() => onChoose(reciter, m)}
            haptic="Light"
            scaleTo={0.98}
          >
            <View
              style={[
                s.moshafRow,
                {
                  backgroundColor: active ? alpha(colors.primary, 0.12) : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text
                style={[s.moshafName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {m.name ?? 'رواية'}
              </Text>
              {active ? <Icon name="check" size={16} color={colors.primary} /> : null}
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  sheet: { flex: 1 },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  sheetTitle: { fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  list: { paddingHorizontal: 16, gap: 16 },

  group: { gap: 6 },
  groupTitle: { fontSize: 14, fontWeight: '700' },
  moshafRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  moshafName: { fontSize: 13, flex: 1 },
})
