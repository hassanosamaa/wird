import React from 'react'
import { SettingsPage } from '@/components/SettingsGroup'
import { RemindersSection } from '@/components/ReminderSettings'

/** The reminders, on a page of their own rather than inside Settings. */
export default function NotificationsScreen() {
  return (
    <SettingsPage title="الإشعارات" subtitle="الأذان والأذكار والقيام وآيات في يومك">
      <RemindersSection />
    </SettingsPage>
  )
}
