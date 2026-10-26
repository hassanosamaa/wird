import React from 'react'
import { type ColorValue } from 'react-native'
import { Tabs } from 'expo-router'
import { GlassTabBar } from '@/components/GlassTabBar'
import { Icon, type IconName } from '@/components/Icons'

function TabIcon({ name, color }: { name: IconName; color: ColorValue }) {
  return <Icon name={name} size={22} color={String(color)} />
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color }) => <TabIcon name="home" color={color} />,
        }}
      />
      <Tabs.Screen
        name="reciters"
        options={{
          title: 'القراء',
          tabBarIcon: ({ color }) => <TabIcon name="headphones" color={color} />,
        }}
      />
      <Tabs.Screen
        name="surahs"
        options={{
          title: 'السور',
          tabBarIcon: ({ color }) => <TabIcon name="book" color={color} />,
        }}
      />
      <Tabs.Screen
        name="radio"
        options={{
          title: 'الإذاعة',
          tabBarIcon: ({ color }) => <TabIcon name="radio" color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'المزيد',
          tabBarIcon: ({ color }) => <TabIcon name="menu" color={color} />,
        }}
      />
      {/* azkar still accessible via /azkar route but not shown in tab bar */}
      <Tabs.Screen name="azkar" options={{ href: null }} />
    </Tabs>
  )
}
