import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPublicShop } from '../../../../apis/shops'
import { wholesaleSummary } from '../../domain/clients'
import { groupCatalog, type PublicShop } from '../../domain/shops'
import { money } from '../../lib/format'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { ProductVisual } from '../../ui/ProductVisual'
import { SendRequestDrawer } from './SendRequestDrawer'
import { StorefrontLayout } from './StorefrontLayout'

/** Pedido de mayoreo: piezas por modelo y talla, con un mínimo en total. */
export function WholesalePage({ client }: { client: SupabaseClient }) {
  const { slug = '' } = useParams()
  const [shop, setShop] = useState<PublicShop | null>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    setFailed(false)
    loadPublicShop(client, slug, request.signal)
      .then((data) => { if (!request.signal.aborted) setShop(data) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, slug, attempt])

  const models = useMemo(() => groupCatalog(shop?.products ?? []), [shop])
  const minimum = shop?.wholesaleMin ?? 0
  const summary = wholesaleSummary(
    Object.fromEntries(Object.entries(quantities).map(([id, value]) => [id, /^\d{1,3}$/.test(value) ? Number(value) : 0])),
    Object.fromEntries((shop?.products ?? []).map((product) => [product.id, product.unitPriceCents])), minimum)

  if (!shop || !shop.wholesaleMin || !models.length) return <StorefrontLayout title="Mayoreo">
    {shop === undefined ? <LoadingData title="Mayoreo" failed={failed} retry={() => setAttempt((value) => value + 1)} /> : <section className="card">
      <h1 tabIndex={-1} className="sr-only">Mayoreo no disponible</h1>
      <EmptyState message="Esta tienda no vende por mayoreo por ahora." action={{ label: 'Ver tiendas', to: '/tiendas' }} />
    </section>}
  </StorefrontLayout>

  return <StorefrontLayout title={`Mayoreo · ${shop.name}`}>
    <div className="storefront-hero">
      <Link className="text-link storefront-back" to={`/tienda/${encodeURIComponent(slug)}`}>Volver a {shop.name}</Link>
      <h1 tabIndex={-1}>Pedido de mayoreo</h1>
      <p>Desde {minimum} piezas en total, combinando modelos y tallas. {shop.name} te confirma el precio de mayoreo y la fecha.</p>
    </div>
    <ul className="wholesale-list">
      {models.map((model) => <li key={model.key} className="card wholesale-model">
        <span className="wholesale-photo" aria-hidden="true"><ProductVisual product={{ ...model.cover, fabricColorHex: model.cover.colorHex }} /></span>
        <div>
          <h2>{model.name}</h2>
          <p className="meta">Precio de lista desde {money.format(model.fromCents / 100)}</p>
          <div className="wholesale-sizes">
            {model.sizes.map((entry) => <div className="field" key={entry.productId}>
              <label htmlFor={`w-${entry.productId}`}>Talla {entry.size}</label>
              <input id={`w-${entry.productId}`} type="number" inputMode="numeric" min={0} max={500} placeholder="0"
                aria-label={`${model.name}, talla ${entry.size}, piezas`} value={quantities[entry.productId] ?? ''}
                onChange={(event) => setQuantities((current) => ({ ...current, [entry.productId]: event.target.value }))} />
            </div>)}
          </div>
        </div>
      </li>)}
    </ul>
    <div className="card wholesale-total" role="status">
      <div>
        <strong>{summary.pieces} {summary.pieces === 1 ? 'pieza' : 'piezas'}</strong>
        <p className="meta">{summary.pieces > 500 ? 'Cada pedido admite hasta 500 piezas.' : summary.missing > 0 ? `Faltan ${summary.missing} para el mínimo` : `${money.format(summary.listCents / 100)} a precio de lista`}</p>
      </div>
      <button type="button" className="button" disabled={summary.missing > 0 || summary.pieces > 500} onClick={() => setSending(true)}>Pedir precio</button>
    </div>
    {sending && <SendRequestDrawer client={client} slug={slug} shopName={shop.name} title="Pedido de mayoreo" requestId={requestId}
      content={{ kind: 'wholesale', lines: summary.lines }} summary={`${summary.pieces} piezas, ${money.format(summary.listCents / 100)} a precio de lista.`}
      onDone={setSent}
      onClose={() => { setSending(false); if (sent) { setRequestId(crypto.randomUUID()); setQuantities({}); setSent(false) } }} />}
  </StorefrontLayout>
}
