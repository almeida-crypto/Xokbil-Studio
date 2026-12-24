import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadFavoriteShops, setFavoriteShop } from '../../../../apis/clients'
import { Icon } from '../../ui/visuals'
import { useClientUser } from './ClientAuth'

/** Tiendas favoritas de la cuenta abierta. Sin cuenta, la lista queda vacía. */
export function useFavorites(client: SupabaseClient) {
  const userId = useClientUser(client)
  const [slugs, setSlugs] = useState<string[]>([])
  useEffect(() => {
    if (!userId) { setSlugs([]); return }
    const request = new AbortController()
    loadFavoriteShops(client, request.signal)
      .then((rows) => { if (!request.signal.aborted) setSlugs(rows) })
      .catch(() => undefined)
    return () => request.abort()
  }, [client, userId])
  return slugs
}

export function FavoriteButton({ client, slug }: { client: SupabaseClient; slug: string }) {
  const userId = useClientUser(client)
  const favorites = useFavorites(client)
  const navigate = useNavigate()
  const [changed, setChanged] = useState<boolean>()
  const [failed, setFailed] = useState(false)
  const active = changed ?? favorites.includes(slug)

  async function toggle() {
    if (!userId) { navigate('/mis-guayaberas'); return }
    setChanged(!active)
    setFailed(false)
    try { await setFavoriteShop(client, slug, !active) } catch { setChanged(active); setFailed(true) }
  }

  return <>
    <button type="button" className="button button-secondary favorite-button" aria-pressed={active} onClick={() => void toggle()}>
      <Icon name="heart" />{active ? 'En favoritas' : 'Guardar tienda'}
    </button>
    {failed && <p className="field-error" role="alert">No pudimos cambiar tus favoritas. Intenta de nuevo.</p>}
  </>
}
