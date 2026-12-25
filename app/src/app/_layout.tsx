import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SessionProvider } from '../lib/session'
import { displayFont, useTheme } from '../ui/theme'

SplashScreen.setOptions({ duration: 350, fade: true })

export default function RootLayout() {
  const { colors, dark } = useTheme()
  useEffect(() => { void SystemUI.setBackgroundColorAsync(colors.bg) }, [colors.bg])
  return <SafeAreaProvider>
    <SessionProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{
        contentStyle: { backgroundColor: colors.bg }, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: displayFont, fontSize: 20 }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal',
        animation: 'slide_from_right',
      }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="tienda/[slug]/index" options={{ title: '' }} />
        <Stack.Screen name="tienda/[slug]/prenda" options={{ title: '', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="entrar" options={{ title: 'Entrar', animation: 'slide_from_bottom' }} />
      </Stack>
    </SessionProvider>
  </SafeAreaProvider>
}
