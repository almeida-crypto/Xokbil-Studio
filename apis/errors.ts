import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

/** Cliente de Supabase y taller activo que recibe cada página. */
export type DataProps = { client: SupabaseClient; workshop: string }

export { businessError } from './businessError'

/** Carga datos del taller, cancela la petición al salir y permite reintentar. */
export function useWorkshopData<T>(client: SupabaseClient, workshop: string,
  load: (client: SupabaseClient, workshop: string, signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    void load(client, workshop, request.signal)
      .then((value) => { if (!request.signal.aborted) setData(value) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
      .finally(() => { if (!request.signal.aborted) setLoading(false) })
    return () => request.abort()
  }, [attempt, client, workshop, load])
  return { data, setData, failed, loading, retry: () => { setFailed(false); setLoading(true); setAttempt((value) => value + 1) } }
}
