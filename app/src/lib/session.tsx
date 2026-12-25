import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { controlSessionRefresh, subscribeAuthState } from '../../../apis/auth'
import { client, keepSessionFresh } from './supabase'

/** `undefined` mientras se comprueba y `null` si no hay cuenta abierta. */
const SessionContext = createContext<string | null | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>()
  useEffect(() => subscribeAuthState(client, setUserId), [])
  useEffect(() => keepSessionFresh(controlSessionRefresh(client)), [])
  return <SessionContext value={userId}>{children}</SessionContext>
}

export const useSession = () => use(SessionContext)
