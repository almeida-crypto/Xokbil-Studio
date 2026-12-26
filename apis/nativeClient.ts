import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** Dónde guarda la sesión cada celular; la app entrega el almacenamiento del sistema. */
export type SessionStorage = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

/** Cliente de Supabase para la app nativa. La web usa `supabaseClient.ts`. */
export function createNativeClient(url: string | undefined, key: string | undefined, storage: SessionStorage): SupabaseClient {
  if (!url || !/^https?:\/\//i.test(url) || !key?.startsWith('sb_publishable_')) {
    throw new Error('Configuración incompleta')
  }
  return createClient(url, key, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
  })
}
