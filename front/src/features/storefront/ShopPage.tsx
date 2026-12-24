import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPublicShop } from '../../../../apis/shops'
import { garments, sizes } from '../../domain/orders'
import { groupCatalog, shopWhatsAppUrl, type CatalogModel, type PublicShop } from '../../domain/shops'
import { matchesSearch, money } from '../../lib/format'
import { Drawer } from '../../ui/Drawer'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { ProductVisual } from '../../ui/ProductVisual'
import { Icon } from '../../ui/visuals'
import { FavoriteButton } from './FavoriteButton'
import { SendRequestDrawer } from './SendRequestDrawer'
import { StorefrontLayout } from './StorefrontLayout'

function priceText(model: CatalogModel) {
  return model.fromCents === model.toCents ? money.format(model.fromCents / 100)
    : `${money.format(model.fromCents / 100)} – ${money.format(model.toCents / 100)}`
}

type Reserve = { itemId: string; quantity: number; summary: string }

const visual = ({ cover }: CatalogModel) => ({ ...cover, fabricColorHex: cover.colorHex })

function ModelDetail({ model, shop, onReserve }: { model: CatalogModel; shop: PublicShop; onReserve: (reserve: Reserve) => void }) {
  const [quantity, setQuantity] = useState('1')
  const [productId, setProductId] = useState((model.sizes.find((entry) => entry.available) ?? model.sizes[0]).productId)
  const chosen = model.sizes.find((entry) => entry.productId === productId) ?? model.sizes[0]
  const { cover } = model
  const message = `Hola, vi en su catálogo «${model.name}» (${chosen.code}), talla ${chosen.size}, a ${money.format(chosen.unitPriceCents / 100)}. ¿La tienen disponible?`

  return <>
    <div className="product-photo"><ProductVisual product={visual(model)} alt={model.name} /></div>
    <p className="product-price">{money.format(chosen.unitPriceCents / 100)}</p>
    <fieldset className="size-picker">
      <legend>Talla</legend>
      {model.sizes.map((entry) => <label key={entry.productId} data-sold-out={!entry.available || undefined}>
        <input type="radio" name="talla" checked={entry.productId === chosen.productId} onChange={() => setProductId(entry.productId)} />
        <span>{entry.size}{!entry.available && <span className="sr-only"> agotada</span>}</span>
      </label>)}
    </fieldset>
    <p className="stock-badge" data-level={chosen.available ? 'ok' : 'out'}>{chosen.available ? 'Disponible' : 'Agotada en esta talla'}</p>
    {cover.description && <p className="product-description">{cover.description}</p>}
    <dl className="client-facts">
      <div><dt>Prenda</dt><dd>{cover.garment}</dd></div>
      <div><dt>Tela</dt><dd>{cover.fabricName}</dd></div>
      <div><dt>Corte</dt><dd>Cuello {cover.collar.toLocaleLowerCase('es-MX')} · Manga {cover.sleeve.toLocaleLowerCase('es-MX')}</dd></div>
      {(cover.designName || cover.embroideryNote) && <div><dt>Bordado</dt><dd>{[cover.designName, cover.embroideryNote].filter(Boolean).join(' · ')}</dd></div>}
    </dl>
    {shop.acceptsReserve && chosen.available && <div className="reserve-row">
      <div className="field">
        <label htmlFor="reserve-quantity">Piezas</label>
        <input id="reserve-quantity" type="number" inputMode="numeric" min={1} max={99} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </div>
      <button type="button" className="button" disabled={!/^[1-9]\d?$/.test(quantity)} onClick={() => onReserve({
        itemId: chosen.productId, quantity: Number(quantity),
        summary: `${model.name}, talla ${chosen.size}, ${quantity} ${quantity === '1' ? 'pieza' : 'piezas'} a ${money.format(chosen.unitPriceCents / 100)} cada una.`,
      })}><Icon name="tag" />Apartar</button>
    </div>}
    {shop.whatsapp
      ? <a className={shop.acceptsReserve && chosen.available ? 'button button-secondary' : 'button'} href={shopWhatsAppUrl(shop.whatsapp, message)} target="_blank" rel="noopener noreferrer">
        <Icon name="share" />Preguntar por WhatsApp
      </a>
      : <p className="hint">Esta tienda atiende en su local{shop.address ? `: ${shop.address}` : ''}.</p>}
  </>
}

export function ShopPage({ client }: { client: SupabaseClient }) {
  const { slug = '' } = useParams()
  const [shop, setShop] = useState<PublicShop | null>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [garment, setGarment] = useState('')
  const [size, setSize] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [openKey, setOpenKey] = useState('')
  const [reserve, setReserve] = useState<Reserve & { requestId: string }>()

  useEffect(() => {
    const request = new AbortController()
    setShop(undefined)
    setFailed(false)
    loadPublicShop(client, slug, request.signal)
      .then((data) => { if (!request.signal.aborted) setShop(data) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, slug, attempt])

  const models = useMemo(() => groupCatalog(shop?.products ?? []), [shop])
  const visible = models.filter((model) =>
    matchesSearch(`${model.name} ${model.cover.fabricName} ${model.cover.designName ?? ''} ${model.cover.embroideryNote}`, query)
    && (!garment || model.cover.garment === garment)
    && (!size || model.sizes.some((entry) => entry.size === size && (!onlyAvailable || entry.available)))
    && (!onlyAvailable || model.available))
  const open = models.find((model) => model.key === openKey)

  if (shop === undefined) return <StorefrontLayout title="Tienda">
    <LoadingData title="Tienda" failed={failed} retry={() => setAttempt((value) => value + 1)} />
  </StorefrontLayout>
  if (!shop) return <StorefrontLayout title="Tienda no disponible">
    <section className="card">
      <h1 tabIndex={-1} className="sr-only">Tienda no disponible</h1>
      <EmptyState message="Esta tienda no existe o no tiene su catálogo publicado." action={{ label: 'Ver todas las tiendas', to: '/tiendas' }} />
    </section>
  </StorefrontLayout>

  const clearFilters = () => { setQuery(''); setGarment(''); setSize(''); setOnlyAvailable(false) }

  return <StorefrontLayout title={shop.name}>
    <div className="storefront-hero">
      <Link className="text-link storefront-back" to="/tiendas">Todas las tiendas</Link>
      <p className="meta">{shop.kind === 'maker' ? 'Taller que confecciona' : 'Tienda de guayaberas'}</p>
      <h1 tabIndex={-1}>{shop.name}</h1>
      {shop.headline && <p>{shop.headline}</p>}
      <ul className="shop-facts">
        <li><Icon name="pin" />{[shop.address, shop.city].filter(Boolean).join(', ')}</li>
        {shop.hours && <li><Icon name="calendar" />{shop.hours}</li>}
        {shop.rating !== undefined && <li><Icon name="star" />{shop.rating} de 5 ({shop.ratingCount} {shop.ratingCount === 1 ? 'opinión' : 'opiniones'})</li>}
      </ul>
      <div className="preview-actions">
      {shop.acceptsCustom && <Link className="button" to={`/tienda/${encodeURIComponent(slug)}/disenar`}><Icon name="sew" />Diseñar a mi medida</Link>}
      {shop.wholesaleMin !== undefined && <Link className="button button-secondary" to={`/tienda/${encodeURIComponent(slug)}/mayoreo`}><Icon name="box" />Mayoreo desde {shop.wholesaleMin} piezas</Link>}
      {shop.whatsapp && <a className="button button-secondary" target="_blank" rel="noopener noreferrer"
        href={shopWhatsAppUrl(shop.whatsapp, `Hola, ${shop.name}. Vi su catálogo en Xokbil Studio y quiero hacer una pregunta.`)}>
        <Icon name="share" />Escribir por WhatsApp
      </a>}
      <FavoriteButton client={client} slug={slug} />
      </div>
    </div>

    {models.length > 0 && <div className="card storefront-filters" role="search" aria-label="Filtrar catálogo">
      <div className="field">
        <label htmlFor="shop-query">Buscar modelo, tela o bordado</label>
        <input id="shop-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="shop-garment">Prenda</label>
        <select id="shop-garment" value={garment} onChange={(event) => setGarment(event.target.value)}>
          <option value="">Todas</option>
          {garments.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="shop-size">Talla</label>
        <select id="shop-size" value={size} onChange={(event) => setSize(event.target.value)}>
          <option value="">Todas</option>
          {sizes.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <label className="check-field">
        <input type="checkbox" checked={onlyAvailable} onChange={(event) => setOnlyAvailable(event.target.checked)} />
        Solo disponibles
      </label>
    </div>}

    <p className="meta" role="status">{visible.length} {visible.length === 1 ? 'modelo' : 'modelos'}</p>
    {visible.length > 0 ? <ul className="product-grid">
      {visible.map((model) => <li key={model.key}>
        <button type="button" className="product-card" onClick={() => setOpenKey(model.key)}>
          <span className="product-card-photo" aria-hidden="true"><ProductVisual product={visual(model)} /></span>
          <strong>{model.name}</strong>
          <span className="meta">Tallas {model.sizes.map((entry) => entry.size).filter((value, index, all) => all.indexOf(value) === index).join(', ')}</span>
          <span className="product-price">{priceText(model)}</span>
          {!model.available && <span className="stock-badge" data-level="out">Agotada</span>}
        </button>
      </li>)}
    </ul> : <section className="card">
      <EmptyState
        message={models.length ? 'Ningún modelo coincide con esos filtros.' : 'Esta tienda aún no publica prendas.'}
        action={models.length ? { label: 'Limpiar filtros', variant: 'secondary', onClick: clearFilters } : undefined}
      />
    </section>}

    <Drawer open={Boolean(open)} title={open?.name ?? 'Prenda'} subtitle={shop.name} onClose={() => setOpenKey('')}>
      {open && <ModelDetail key={open.key} model={open} shop={shop} onReserve={(value) => { setOpenKey(''); setReserve({ ...value, requestId: crypto.randomUUID() }) }} />}
    </Drawer>
    {reserve && <SendRequestDrawer client={client} slug={slug} shopName={shop.name} title="Apartar prenda" requestId={reserve.requestId}
      content={{ kind: 'reserve', itemId: reserve.itemId, quantity: reserve.quantity }} summary={reserve.summary}
      onDone={() => undefined} onClose={() => setReserve(undefined)} />}
  </StorefrontLayout>
}
