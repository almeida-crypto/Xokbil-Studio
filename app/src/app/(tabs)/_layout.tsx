import { Tabs } from 'expo-router'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../ui/theme'

export default function TabsLayout() {
  const { colors } = useTheme()
  return <Tabs screenOptions={{
    headerShown: false, sceneStyle: { backgroundColor: colors.bg }, tabBarActiveTintColor: colors.action, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border }, tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
    animation: 'fade',
  }}>
    <Tabs.Screen name="index" options={{ title: 'Tiendas', tabBarIcon: ({ color }) => <Icon name="tag" color={String(color)} /> }} />
    <Tabs.Screen name="cuenta" options={{ title: 'Mi cuenta', tabBarIcon: ({ color }) => <Icon name="people" color={String(color)} /> }} />
  </Tabs>
}
