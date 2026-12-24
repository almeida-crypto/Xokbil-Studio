import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPublicShops } from '../../../../apis/shops'
import type { PublicShopSummary } from '../../domain/shops'
import { matchesSearch } from '../../lib/format'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { Icon } from '../../ui/visuals'
import { XokbilEmblem } from '../../ui/XokbilEmblem'
import { StorefrontLayout } from './StorefrontLayout'

export function ShopsPage({ client }: { client: SupabaseClient }) {
  const [shops, setShops] = useState<PublicShopSummary[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const request = new AbortController()
    setFailed(false)
    loadPublicShops(client, request.signal)
      .then((rows) => { if (!request.signal.aborted) setShops(rows) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, attempt])

  const visible = shops?.filter((shop) => matchesSearch(`${shop.name} ${shop.city} ${shop.headline}`, query)) ?? []

  return <StorefrontLayout title="Tiendas de guayaberas">
    <div className="storefront-hero">
      <h1 tabIndex={-1}>Tiendas y talleres de guayaberas</h1>
      <p>Mira sus catálogos, revisa tallas disponibles y escríbeles directo.</p>
      {shops && shops.length > 0 && <div className="field storefront-search">
        <label htmlFor="shops-search">Buscar por nombre o ciudad</label>
        <input id="shops-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>}
    </div>
    {!shops ? <LoadingData title="Tiendas" failed={failed} retry={() => setAttempt((value) => value + 1)} />
      : visible.length === 0 ? <section className="card">
        <EmptyState
          message={shops.length ? 'Ninguna tienda coincide con esa búsqueda.' : 'Todavía no hay tiendas con catálogo publicado.'}
          action={shops.length ? { label: 'Limpiar búsqueda', variant: 'secondary', onClick: () => setQuery('') } : undefined}
        />
      </section>
      : <ul className="shop-grid">
        {visible.map((shop) => <li key={shop.slug}>
          <Link className="shop-card" to={`/tienda/${encodeURIComponent(shop.slug)}`}>
            <span className="shop-card-cover" aria-hidden="true">
              {shop.photoUrl ? <img src={shop.photoUrl} alt="" loading="lazy" decoding="async" /> : <XokbilEmblem />}
            </span>
            <span className="shop-card-body">
              <strong>{shop.name}</strong>
              <span className="shop-card-place"><Icon name="pin" />{shop.city}</span>
              {shop.headline && <span>{shop.headline}</span>}
              <span className="meta">{shop.kind === 'maker' ? 'Taller que confecciona' : 'Tienda'} · {shop.productCount} {shop.productCount === 1 ? 'prenda' : 'prendas'}</span>
            </span>
          </Link>
        </li>)}
      </ul>}
  </StorefrontLayout>
}
