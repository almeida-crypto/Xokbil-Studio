import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { Linking } from 'react-native'
import { controlSessionRefresh, subscribeAuthState } from '../../../apis/auth'
import { finishGoogle } from './google'
import { client, keepSessionFresh } from './supabase'

/** `undefined` mientras se comprueba y `null` si no hay cuenta abierta. */
const SessionContext = createContext<string | null | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>()
  useEffect(() => subscribeAuthState(client, setUserId), [])
  useEffect(() => keepSessionFresh(controlSessionRefresh(client)), [])
  // Si Android cerró la app mientras se elegía la cuenta de Google, el acceso termina al reabrirla.
  useEffect(() => { void Linking.getInitialURL().then(finishGoogle).catch(() => undefined) }, [])
  return <SessionContext value={userId}>{children}</SessionContext>
}

export const useSession = () => use(SessionContext)
