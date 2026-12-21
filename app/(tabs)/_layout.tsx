import React from 'react'
import { type ColorValue } from 'react-native'
import { Tabs } from 'expo-router'
import { GlassTabBar, FeedTabIcon } from '@/components/GlassTabBar'
import { Icon, type IconName } from '@/components/Icons'

/**
 * A tab's face.
 *
 * The chosen tab's icon is left to be gold — the set is drawn in gold and
 * that is what marks the tab you are on — while the rest take the muted ink
 * the bar hands down, so the row reads as one chosen out of five.
 */
function TabIcon({
  name, color, focused,
}: {
  name: IconName
  color: ColorValue
  focused: boolean
}) {
  return <Icon name={name} size={22} color={focused ? undefined : String(color)} />
}

/**
 * The five places the app goes.
 *
 * The home screen is the state of the reader's day — the wird, the prayer
 * times, the bookmark, the beads, the khatmah, the adhkar. In the middle,
 * under the app's own mark, «النهارده»: the day's posts. The other three are
 * places: the mushaf, the recitations and the reading library. The radio
 * stations and the downloads sit in the side panel. Each tab opens its own screen and nothing else.
 *
 * `more` is not among them. It lives outside this group as a plain route, so
 * the bar has exactly five buttons and nothing has to be filtered out of it.
 * Everything on it is reached by dragging the panel in from the end edge —
 * see SettingsDrawer — a tab spent on a list of links is a tab not spent
 * on the Quran.
 */
export default function TabsLayout() {
  return (
    <Tabs
      // The app is dark by its own default — see ThemeProvider — and none
      // of these five screens differs from it, so the bar needs no theme
      // scope of its own any more.
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        // Moving between tabs fades as moving between pages does.
        animation: 'fade',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="surahs"
        options={{
          title: 'القرآن',
          tabBarIcon: ({ color, focused }) => <TabIcon name="mushaf" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: 'النهارده',
          // The middle disc: the app's own mark, opening the day's posts.
          tabBarIcon: () => <FeedTabIcon />,
        }}
      />
      <Tabs.Screen
        name="reciters"
        options={{
          title: 'الاستماع',
          tabBarIcon: ({ color, focused }) => <TabIcon name="headphones" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'المكتبة',
          tabBarIcon: ({ color, focused }) => <TabIcon name="book" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  )
}
