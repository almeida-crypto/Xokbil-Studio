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
import { useFavorites } from './FavoriteButton'
import { StorefrontLayout } from './StorefrontLayout'

export function ShopsPage({ client }: { client: SupabaseClient }) {
  const [shops, setShops] = useState<PublicShopSummary[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'' | 'custom' | 'wholesale' | 'favorites'>('')
  const favorites = useFavorites(client)

  useEffect(() => {
    const request = new AbortController()
    setFailed(false)
    loadPublicShops(client, request.signal)
      .then((rows) => { if (!request.signal.aborted) setShops(rows) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, attempt])

  const visible = shops?.filter((shop) => matchesSearch(`${shop.name} ${shop.city} ${shop.headline}`, query)
    && (filter !== 'custom' || shop.acceptsCustom) && (filter !== 'wholesale' || shop.wholesaleMin !== undefined)
    && (filter !== 'favorites' || favorites.includes(shop.slug))) ?? []
  const filters = [
    ['', 'Todas'], ['custom', 'Diseño a medida'], ['wholesale', 'Mayoreo'], ...(favorites.length ? [['favorites', 'Mis favoritas']] : []),
  ] as [typeof filter, string][]

  return <StorefrontLayout title="Tiendas de guayaberas">
    <div className="storefront-hero">
      <h1 tabIndex={-1}>Tiendas y talleres de guayaberas</h1>
      <p>Mira sus catálogos, revisa tallas disponibles y escríbeles directo.</p>
      {shops && shops.length > 0 && <div className="field storefront-search">
        <label htmlFor="shops-search">Buscar por nombre o ciudad</label>
        <input id="shops-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>}
      {shops && shops.length > 0 && <div className="preview-actions" role="group" aria-label="Filtrar tiendas">
        {filters.map(([value, label]) => <button key={value} type="button" className="button button-secondary" aria-pressed={filter === value}
          onClick={() => setFilter(value)}>{label}</button>)}
      </div>}
    </div>
    {!shops ? <LoadingData title="Tiendas" failed={failed} retry={() => setAttempt((value) => value + 1)} />
      : visible.length === 0 ? <section className="card">
        <EmptyState
          message={shops.length ? 'Ninguna tienda coincide.' : 'Todavía no hay tiendas con catálogo publicado.'}
          action={shops.length ? { label: 'Ver todas', variant: 'secondary', onClick: () => { setQuery(''); setFilter('') } } : undefined}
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
              {(shop.acceptsCustom || shop.wholesaleMin !== undefined || shop.rating !== undefined) && <span className="shop-card-tags">
                {shop.rating !== undefined && <span className="tag">{shop.rating} de 5</span>}
                {shop.acceptsCustom && <span className="tag">A medida</span>}
                {shop.wholesaleMin !== undefined && <span className="tag">Mayoreo</span>}
              </span>}
            </span>
          </Link>
        </li>)}
      </ul>}
  </StorefrontLayout>
}
