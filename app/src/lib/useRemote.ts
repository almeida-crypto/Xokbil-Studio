import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'

const memory = new Map<string, { value: unknown; at: number }>()
const watchers = new Set<{ key: string; run: () => void }>()
const staleAfterMs = 30_000

/** Vuelve a cargar lo que cambió en otra pantalla: todas las claves que empiezan con `prefix`. */
export function refreshRemote(prefix: string) {
  for (const [key, entry] of memory) if (key.startsWith(prefix)) entry.at = 0
  for (const watcher of watchers) if (watcher.key.startsWith(prefix)) watcher.run()
}

/** Olvida lo que cargó la cuenta anterior. */
export const forgetRemote = () => memory.clear()

/**
 * Carga datos y los recuerda mientras la app esté abierta: al volver a una pantalla se ven al instante
 * y se actualizan en segundo plano. Si la clave es `null`, no carga nada.
 */
export function useRemote<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const saved = () => key === null ? undefined : memory.get(key)?.value as T | undefined
  const [state, setState] = useState(() => ({ key, data: saved(), failed: false }))
  const [refreshing, setRefreshing] = useState(false)
  const request = useRef<AbortController>(null)
  const loader = useRef(load)
  loader.current = load
  // Al cambiar de clave nunca se muestran los datos de la anterior.
  const current = state.key === key ? state : { key, data: saved(), failed: false }

  const run = useCallback(async () => {
    if (key === null) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    try {
      const value = await loader.current(controller.signal)
      if (controller.signal.aborted) return
      memory.set(key, { value, at: Date.now() })
      setState({ key, data: value, failed: false })
    } catch {
      if (!controller.signal.aborted) setState({ key, data: memory.get(key)?.value as T | undefined, failed: true })
    }
  }, [key])

  useEffect(() => {
    if (key === null) return
    const watcher = { key, run: () => void run() }
    watchers.add(watcher)
    return () => { watchers.delete(watcher); request.current?.abort() }
  }, [key, run])

  useFocusEffect(useCallback(() => {
    if (key !== null && Date.now() - (memory.get(key)?.at ?? 0) > staleAfterMs) void run()
  }, [key, run]))

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await run()
    setRefreshing(false)
  }, [run])

  const retry = useCallback(async () => {
    setState((value) => ({ ...value, failed: false }))
    await run()
  }, [run])

  /** Cambia los datos mostrados sin esperar otra carga. */
  const update = useCallback((change: (value: T) => T) => {
    const entry = key === null ? undefined : memory.get(key)
    if (key === null || !entry) return
    const value = change(entry.value as T)
    memory.set(key, { value, at: entry.at })
    setState({ key, data: value, failed: false })
  }, [key])

  return { data: current.data, failed: current.failed, refreshing, refresh, retry, update }
}
