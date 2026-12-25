import { useCallback } from 'react'
import { loadClientProfile, loadClientRequests, loadFavoriteShops, setFavoriteShop } from '../../../apis/clients'
import type { ClientRequest, RequestStatus } from '../../../front/src/domain/clients'
import { failureText, toast } from './feedback'
import { useSession } from './session'
import { client } from './supabase'
import { refreshRemote, useRemote } from './useRemote'

const key = (userId: string | null | undefined, name: string) => userId ? `cliente:${userId}:${name}` : null

export const useClientRequests = () => useRemote(key(useSession(), 'solicitudes'), (signal) => loadClientRequests(client, signal))
export const useClientProfile = () => useRemote(key(useSession(), 'perfil'), (signal) => loadClientProfile(client, signal))
export const refreshClientRequests = () => refreshRemote('cliente:')

/** Tiendas favoritas de la cuenta. El corazón cambia al tocarlo y regresa si no se pudo guardar. */
export function useFavorites() {
  const { data, update } = useRemote(key(useSession(), 'favoritas'), (signal) => loadFavoriteShops(client, signal))
  const set = useCallback(async (slug: string, on: boolean) => {
    const apply = (value: boolean) => update((slugs) => value ? [...slugs.filter((item) => item !== slug), slug] : slugs.filter((item) => item !== slug))
    apply(on)
    try {
      await setFavoriteShop(client, slug, on)
    } catch (failure) {
      apply(!on)
      toast(failureText(failure, 'No pudimos guardar tu favorita. Intenta de nuevo.'))
    }
  }, [update])
  return { slugs: data, set }
}

/** Los mismos estados, dichos desde el lado de quien compra. */
const labels: Partial<Record<RequestStatus, string>> = {
  sent: 'Enviada', quoted: 'Revisa el precio', accepted: 'Falta anticipo', receipt: 'Comprobante enviado', completed: 'Recibida', rejected: 'No disponible',
}
export const clientLabel = (request: ClientRequest) => request.status === 'accepted' && !request.depositCents ? 'Aceptada' : labels[request.status]
