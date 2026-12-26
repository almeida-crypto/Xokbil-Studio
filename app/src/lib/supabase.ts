import './webCrypto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import { createNativeClient } from '../../../apis/nativeClient'

/** Único cliente de la app. La sesión se guarda en el almacenamiento privado de la aplicación. */
export const client = createNativeClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, AsyncStorage,
)

/** Renueva la sesión solo con la app abierta, para no gastar batería en segundo plano. */
export function keepSessionFresh(refresh: { start: () => void; stop: () => void }) {
  const apply = (state?: string | null) => (state === 'active' ? refresh.start() : refresh.stop())
  apply(AppState.currentState)
  const subscription = AppState.addEventListener('change', apply)
  return () => subscription.remove()
}
