import React from 'react'
import { StyleSheet, View } from 'react-native'
import { SettingsPage } from '@/components/SettingsGroup'
import { OfflineQuranCard } from '@/components/OfflineQuranCard'

/** The whole mushaf and its tafsir, fetched ahead of time for reading with no connection. */
export default function OfflineScreen() {
  return (
    <SettingsPage title="القراءة بدون إنترنت">
      <View style={s.gap}>
        <OfflineQuranCard />
      </View>
    </SettingsPage>
  )
}

const s = StyleSheet.create({ gap: { marginTop: 20 } })
