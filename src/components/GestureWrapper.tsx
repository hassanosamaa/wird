import React from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

// Web fallback — GestureHandlerRootView is not needed on web
// and its import chain breaks the web bundle.
export function GestureWrapper({
  children,
  style,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return <View style={style}>{children}</View>
}
