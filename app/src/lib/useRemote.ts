import { useCallback, useEffect, useRef, useState } from 'react'

const memory = new Map<string, unknown>()

/**
 * Carga datos y los recuerda mientras la app esté abierta: al volver a una pantalla se ven al instante
 * y se actualizan en segundo plano.
 */
export function useRemote<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => memory.get(key) as T | undefined)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const request = useRef<AbortController>(null)
  const loader = useRef(load)
  loader.current = load

  const run = useCallback(async () => {
    request.current?.abort()
    const current = new AbortController()
    request.current = current
    setFailed(false)
    try {
      const value = await loader.current(current.signal)
      if (current.signal.aborted) return
      memory.set(key, value)
      setData(value)
    } catch {
      if (!current.signal.aborted) setFailed(true)
    }
  }, [key])

  useEffect(() => {
    setData(memory.get(key) as T | undefined)
    void run()
    return () => request.current?.abort()
  }, [key, run])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await run()
    setRefreshing(false)
  }, [run])

  return { data, failed, refreshing, refresh, retry: run }
}
