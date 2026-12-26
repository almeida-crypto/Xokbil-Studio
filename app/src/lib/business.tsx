import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadUserMemberships, type Membership } from '../../../apis/auth'
import { useSession } from './session'
import { client } from './supabase'
import { forgetRemote, useRemote } from './useRemote'

const storageKey = 'xokbil-negocio'
type Saved = { userId: string; memberships: Membership[]; currentId?: string }

type Business = {
  /** Ya se sabe qué recordaba el celular: evita que la pestaña del negocio aparezca de golpe. */
  ready: boolean
  memberships: Membership[]
  current?: Membership
  /** Resultado de consultar los negocios de la cuenta abierta. */
  status: 'loading' | 'done' | 'failed'
  choose: (id: string) => void
  reload: () => void
}
const BusinessContext = createContext<Business | undefined>(undefined)

/** Negocios de la cuenta. Se recuerdan en el celular para abrir directo en ellos la próxima vez. */
export function BusinessProvider({ children }: { children: ReactNode }) {
  const userId = useSession()
  const [ready, setReady] = useState(false)
  const [saved, setSaved] = useState<Saved>()
  const [result, setResult] = useState<{ userId: string; ok: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const lastUser = useRef<string | null>(null)

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((raw) => { if (raw) setSaved((value) => value ?? JSON.parse(raw) as Saved) })
      .catch(() => undefined).finally(() => setReady(true))
  }, [])

  const store = useCallback((value: Saved | undefined) => {
    setSaved(value)
    void (value ? AsyncStorage.setItem(storageKey, JSON.stringify(value)) : AsyncStorage.removeItem(storageKey)).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!ready || userId === undefined) return
    if (lastUser.current && lastUser.current !== userId) forgetRemote()
    lastUser.current = userId
    if (userId === null) { store(undefined); setResult(undefined); return }
    const request = new AbortController()
    loadUserMemberships(client, userId, request.signal).then((memberships) => {
      if (request.signal.aborted) return
      setSaved((value) => {
        const next = { userId, memberships, currentId: value?.userId === userId ? value.currentId : undefined }
        void AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined)
        return next
      })
      setResult({ userId, ok: true })
    }).catch(() => { if (!request.signal.aborted) setResult({ userId, ok: false }) })
    return () => request.abort()
  }, [ready, userId, store, attempt])

  const value = useMemo<Business>(() => {
    // Lo recordado de otra cuenta no se muestra.
    const mine = saved && (userId === undefined || saved.userId === userId) ? saved : undefined
    const memberships = mine?.memberships ?? []
    return {
      ready, memberships,
      current: memberships.find(({ id }) => id === mine?.currentId) ?? memberships[0],
      status: userId && result?.userId === userId ? (result.ok ? 'done' : 'failed') : 'loading',
      choose: (id) => { if (mine) store({ ...mine, currentId: id }) },
      reload: () => setAttempt((count) => count + 1),
    }
  }, [ready, saved, userId, result, store])
  return <BusinessContext value={value}>{children}</BusinessContext>
}

export function useBusiness() {
  const value = use(BusinessContext)
  if (!value) throw new Error('Falta BusinessProvider')
  return value
}

/** Negocio abierto y lo que puede hacer esta persona. Solo dentro de las pantallas del negocio. */
export function useWorkshop() {
  const { current } = useBusiness()
  if (!current) throw new Error('No hay un negocio abierto')
  const { role, kind } = current
  return {
    ...current, isAdmin: role === 'admin', isMaker: kind === 'maker',
    canSell: role !== 'production', canProduce: role !== 'counter' && kind === 'maker',
  }
}

/** Datos del negocio abierto, recordados por separado para cada uno. */
export function useWorkshopRemote<T>(name: string, load: (workshop: string, signal: AbortSignal) => Promise<T>) {
  const { id } = useWorkshop()
  return useRemote(`negocio:${id}:${name}`, (signal) => load(id, signal))
}

/** Al abrirse la sesión, vuelve a lo que se estaba haciendo o abre el negocio de la cuenta. */
export function useLeaveAfterSignIn(back: string | undefined, enabled = true) {
  const userId = useSession()
  const { status, memberships } = useBusiness()
  const target = back ?? (memberships.length ? '/negocio' : '/cuenta')
  const go = enabled && Boolean(userId) && status !== 'loading'
  useEffect(() => { if (go) router.dismissTo(target as '/') }, [go, target])
}
