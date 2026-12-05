import React from 'react'
import { useRouter } from 'expo-router'
import { SettingsGroup, SettingsPage, SettingsRow } from '@/components/SettingsGroup'
import { RemindersSection } from '@/components/ReminderSettings'

/** The reminders, on a page of their own rather than inside Settings. */
export default function NotificationsScreen() {
  const router = useRouter()
  return (
    <SettingsPage title="الإشعارات" subtitle="الأذان والأذكار والقيام وآيات في يومك">
      <SettingsGroup title="أوقات الذكر">
        <SettingsRow
          icon="bell"
          label="أذكار الصباح والمساء والملك والكهف والأدعية"
          desc="إشعار ثابت لما ييجي وقت كل واحد — تقفله أو تغيّر ميعاده من هنا"
          onPress={() => router.push('/timed' as never)}
        />
      </SettingsGroup>
      <RemindersSection />
    </SettingsPage>
  )
}
