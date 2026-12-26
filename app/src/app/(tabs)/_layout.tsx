import { router, Tabs } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated'
import { useBusiness } from '../../lib/business'
import { Icon, type IconName } from '../../ui/Icon'
import { displayFont, useTheme } from '../../ui/theme'

/** El ícono de la pestaña abierta salta un poco y se marca con un fondo. */
function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: string }) {
  const { colors } = useTheme()
  const still = useReducedMotion()
  const amount = useSharedValue(focused ? 1 : 0)
  useEffect(() => { amount.value = still ? Number(focused) : withSpring(Number(focused), { damping: 14, stiffness: 220 }) }, [amount, focused, still])
  const pill = useAnimatedStyle(() => ({ opacity: amount.value, transform: [{ scaleX: 0.5 + amount.value * 0.5 }] }))
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: 1 + amount.value * 0.1 }] }))
  return <View style={styles.icon}>
    <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: colors.rowSelected }, pill]} />
    <Animated.View style={lift}><Icon name={name} color={color} /></Animated.View>
  </View>
}
const tab = (name: IconName) => ({ focused, color }: { focused: boolean; color: unknown }) => <TabIcon name={name} focused={focused} color={String(color)} />

/** Quien atiende un negocio ve sus tareas; quien compra ve las tiendas. */
export default function TabsLayout() {
  const { colors } = useTheme()
  const { ready, current } = useBusiness()
  // Un instante, mientras el celular recuerda si la cuenta tiene un negocio.
  if (!ready) return null
  const sells = current !== undefined && current.role !== 'production'
  const work = current?.kind !== 'maker' ? { title: 'Inventario', icon: 'box' as const }
    : sells ? { title: 'Pedidos', icon: 'orders' as const } : { title: 'Producción', icon: 'board' as const }
  const business = (show: boolean) => ({ href: show ? undefined : null })
  const header = {
    headerShown: true, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false,
    headerTitleStyle: { fontFamily: displayFont, fontSize: 26 },
  }
  return <Tabs backBehavior="history" screenOptions={{
    headerShown: false, sceneStyle: { backgroundColor: colors.bg }, tabBarActiveTintColor: colors.action, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border }, tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
    animation: 'fade',
  }}>
    <Tabs.Screen name="negocio" options={{ title: 'Inicio', ...business(current !== undefined), tabBarIcon: tab('home') }} />
    <Tabs.Screen name="trabajo" options={{ title: work.title, ...business(current !== undefined), ...header, tabBarIcon: tab(work.icon) }} />
    <Tabs.Screen name="vender" options={{
      title: 'Vender', ...business(sells), tabBarAccessibilityLabel: 'Vender: abre una venta nueva',
      tabBarIcon: () => <View style={[styles.sell, { backgroundColor: colors.action }]}><Icon name="cart" color={colors.onAction} size={24} /></View>,
    }} listeners={{ tabPress: (event) => { event.preventDefault(); router.push('/negocio/venta') } }} />
    <Tabs.Screen name="clientes" options={{ title: 'Clientes', ...business(sells), ...header, tabBarIcon: tab('people') }} />
    <Tabs.Screen name="index" options={{ title: 'Tiendas', ...business(!current), tabBarIcon: tab('search') }} />
    <Tabs.Screen name="compras" options={{ title: 'Compras', ...business(!current), tabBarIcon: tab('tag') }} />
    <Tabs.Screen name="cuenta" options={{ title: 'Mi cuenta', tabBarIcon: tab('account') }} />
  </Tabs>
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 15 },
  sell: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: -22, elevation: 4 },
})
