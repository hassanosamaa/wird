import { createContext, useContext } from 'react'

/** Set inside a SettingsPage, so shared pieces (SectionHeading) take the settings look. */
export const SettingsScope = createContext(false)

export function useSettingsScope(): boolean {
  return useContext(SettingsScope)
}
