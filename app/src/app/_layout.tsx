import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { BusinessProvider } from '../lib/business'
import { SessionProvider } from '../lib/session'
import { displayFont, useTheme } from '../ui/theme'

// Quien entra por un enlace directo puede regresar a las pestañas.
export const unstable_settings = { anchor: '(tabs)' }

SplashScreen.setOptions({ duration: 350, fade: true })

const titles = {
  'crear-cuenta': 'Crear cuenta', verificar: 'Verifica tu correo', recuperar: 'Recuperar contraseña', perfil: 'Mis datos y medidas',
  'eliminar-cuenta': 'Eliminar cuenta', 'tienda/[slug]/mayoreo': 'Mayoreo', 'negocio/pedidos': 'Pedidos', 'negocio/produccion': 'Producción',
  'negocio/inventario': 'Inventario', 'negocio/venta': 'Nueva venta', 'negocio/ventas': 'Ventas', 'negocio/solicitudes': 'Solicitudes', 'negocio/catalogo': 'Mi catálogo',
}

export default function RootLayout() {
  const { colors, dark } = useTheme()
  useEffect(() => { void SystemUI.setBackgroundColorAsync(colors.bg) }, [colors.bg])
  return <SafeAreaProvider>
    <SessionProvider>
      <BusinessProvider>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Stack screenOptions={{
          title: '', contentStyle: { backgroundColor: colors.bg }, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: displayFont, fontSize: 20 }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal',
          animation: 'slide_from_right',
        }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="tienda/[slug]/prenda" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="entrar" options={{ title: 'Entrar', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="enviar" options={{ animation: 'slide_from_bottom' }} />
          {Object.entries(titles).map(([name, title]) => <Stack.Screen key={name} name={name} options={{ title }} />)}
        </Stack>
      </BusinessProvider>
    </SessionProvider>
  </SafeAreaProvider>
}
