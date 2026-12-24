import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadClientRequests, loadShopMaterials } from '../../../../apis/clients'
import { loadPublicShop } from '../../../../apis/shops'
import { pleatOptions, simpleEmbroidery, withEmbroidery, type SimpleEmbroidery } from '../../domain/clients'
import {
  blankDraft, collars, embroideryZoneLabels, embroideryZones, garments, maxGarmentEmbroideries, pockets, sizes, sleeves, validateStep,
  type Draft, type EmbroideryZone, type OrderCatalog,
} from '../../domain/orders'
import type { PublicShop } from '../../domain/shops'
import { DraftVisual } from '../../ui/DraftVisual'
import { EmptyState } from '../../ui/EmptyState'
import { autoRepeat, fabricTone, isBackZone, threadTone } from '../../ui/garmentShape'
import { LoadingData } from '../../ui/LoadingData'
import { SendRequestDrawer } from './SendRequestDrawer'
import { StorefrontLayout } from './StorefrontLayout'

type Saved = { draft: Draft; choice: SimpleEmbroidery }
const storageKey = (slug: string) => `xokbil-diseno:${slug}`

function readSaved(slug: string): Saved | undefined {
  try {
    const raw = sessionStorage.getItem(storageKey(slug))
    return raw ? JSON.parse(raw) as Saved : undefined
  } catch { return undefined }
}

function Choices<T extends string>({ legend, name, options, value, onChange }: {
  legend: string; name: string; value: T; onChange: (value: T) => void
  options: readonly { value: T; label: string; color?: string }[]
}) {
  return <fieldset className="size-picker">
    <legend>{legend}</legend>
    {options.map((option) => <label key={option.value}>
      <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
      <span>{option.color && <i className="choice-swatch" style={{ background: option.color }} aria-hidden="true" />}{option.label}</span>
    </label>)}
  </fieldset>
}

const plain = <T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }))

function Designer({ client, shop, catalog, slug, initialRequestId, start }: {
  client: SupabaseClient; shop: PublicShop; catalog: OrderCatalog; slug: string; initialRequestId: string
  start?: { draft: Draft; name: string; note: string }
}) {
  const [initial] = useState<Saved>(() => {
    const saved = start ? undefined : readSaved(slug)
    const base = start?.draft ?? saved?.draft ?? { ...blankDraft, frontPleats: '8', backPleats: '8' }
    const known = <Item extends { id: string }>(items: readonly Item[], id: string) => items.some((item) => item.id === id)
    const choice = saved?.choice ?? simpleEmbroidery(base)
    return {
      draft: { ...base, designId: '', fabricId: known(catalog.fabrics, base.fabricId) ? base.fabricId : catalog.fabrics[0]?.id ?? '' },
      choice: known(catalog.embroideries, choice.designId) ? choice : { designId: '', threadIds: [], zones: [] },
    }
  })
  const [draft, setDraft] = useState(initial.draft)
  const [choice, setChoice] = useState(initial.choice)
  const [back, setBack] = useState(false)
  const [sending, setSending] = useState(false)
  const [requestId, setRequestId] = useState(initialRequestId)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  // Se conserva al recargar o al entrar con Google.
  useEffect(() => {
    try { sessionStorage.setItem(storageKey(slug), JSON.stringify({ draft, choice })) } catch { /* Solo se pierde al recargar. */ }
  }, [slug, draft, choice])

  const design = catalog.embroideries.find(({ id }) => id === choice.designId)
  const finalDraft = useMemo(() => withEmbroidery(draft, choice, catalog, (zone, id) =>
    autoRepeat(zone, draft, catalog.embroideries.find((item) => item.id === id))), [draft, choice, catalog])
  const update = (patch: Partial<Draft>) => { setDraft((current) => ({ ...current, ...patch })); setError('') }
  const pleats = pleatOptions.some(({ value }) => value === draft.frontPleats) ? draft.frontPleats : '8'

  function chooseDesign(designId: string) {
    setError('')
    setChoice((current) => ({
      designId,
      threadIds: Array.from({ length: catalog.embroideries.find(({ id }) => id === designId)?.blocks ?? 0 }, (_, index) =>
        current.threadIds[index] ?? catalog.threads[index % Math.max(1, catalog.threads.length)]?.id ?? ''),
      zones: current.zones.length ? current.zones : ['chest-left'],
    }))
  }

  function toggleZone(zone: EmbroideryZone) {
    setError('')
    setBack(isBackZone(zone))
    setChoice((current) => ({
      ...current, zones: current.zones.includes(zone) ? current.zones.filter((item) => item !== zone) : [...current.zones, zone],
    }))
  }

  function review() {
    const issue = [0, 1, 2].map((step) => validateStep(finalDraft, step, catalog)).find(Boolean)
    const missingZone = design && !finalDraft.embroideries?.length ? 'Elige al menos un lugar para el bordado.' : ''
    if (issue || missingZone) { setError(issue?.message ?? missingZone); return }
    setSending(true)
  }

  const section = (title: string, children: ReactNode) => <section className="card workflow-card"><h2>{title}</h2>{children}</section>

  return <>
    <div className="storefront-hero">
      <Link className="text-link storefront-back" to={`/tienda/${encodeURIComponent(slug)}`}>Volver a {shop.name}</Link>
      <h1 tabIndex={-1}>Diseña tu guayabera</h1>
      <p>Elige y mira cómo queda. {shop.name} te confirma precio y fecha antes de cobrar.</p>
    </div>
    <div className="designer-grid">
      <aside className="card designer-preview" aria-label="Vista de tu guayabera">
        <div className="preview-actions" role="group" aria-label="Cara de la prenda">
          <button type="button" className="button button-secondary" aria-pressed={!back} onClick={() => setBack(false)}>Frente</button>
          <button type="button" className="button button-secondary" aria-pressed={back} onClick={() => setBack(true)}>Espalda</button>
        </div>
        <DraftVisual draft={finalDraft} catalog={catalog} back={back} />
        <p className="meta">Dibujo de referencia. El tono real de la tela puede variar.</p>
      </aside>
      <div className="designer-options">
        {section('Prenda y tela', <>
          <Choices legend="Prenda" name="garment" options={plain(garments)} value={draft.garment as (typeof garments)[number]} onChange={(garment) => update({ garment })} />
          <Choices legend="Tela" name="fabric" value={draft.fabricId} onChange={(fabricId) => update({ fabricId })}
            options={catalog.fabrics.map((item) => ({ value: item.id, label: item.name, color: fabricTone(item.name, item.colorHex).fill }))} />
        </>)}
        {section('Corte', <>
          {draft.garment !== 'Filipina' && <Choices legend="Cuello" name="collar" options={plain(collars)} value={draft.collar as (typeof collars)[number]} onChange={(collar) => update({ collar })} />}
          <Choices legend="Manga" name="sleeve" options={plain(sleeves)} value={draft.sleeve as (typeof sleeves)[number]} onChange={(sleeve) => update({ sleeve })} />
          <Choices legend="Bolsas" name="pockets" options={plain(pockets)} value={draft.pockets as (typeof pockets)[number]} onChange={(value) => update({ pockets: value })} />
          <Choices legend="Alforzas (pliegues verticales)" name="pleats" options={pleatOptions} value={pleats as (typeof pleatOptions)[number]['value']}
            onChange={(count) => update({ frontPleats: count, backPleats: count })} />
        </>)}
        {catalog.embroideries.length > 0 && catalog.threads.length > 0 && section('Bordado', <>
          <Choices legend="Dibujo" name="design" value={choice.designId} onChange={chooseDesign}
            options={[{ value: '', label: 'Sin bordado' }, ...catalog.embroideries.map((item) => ({ value: item.id, label: item.name }))]} />
          {design && Array.from({ length: design.blocks ?? 1 }, (_, block) => <Choices key={block} name={`thread-${block}`}
            legend={(design.blocks ?? 1) > 1 ? `Color ${block + 1}` : 'Color del hilo'} value={choice.threadIds[block] ?? ''}
            onChange={(id) => setChoice((current) => ({ ...current, threadIds: Array.from({ length: design.blocks ?? 1 }, (_item, index) => index === block ? id : current.threadIds[index] ?? id) }))}
            options={catalog.threads.map((item) => ({ value: item.id, label: item.name, color: threadTone(item.name, item.colorHex).fill }))} />)}
          {design && <fieldset className="size-picker">
            <legend>Dónde va (hasta {maxGarmentEmbroideries} lugares)</legend>
            {embroideryZones.filter((zone) => zone !== 'pockets' || draft.pockets !== 'Sin bolsas').map((zone) => <label key={zone}>
              <input type="checkbox" checked={choice.zones.includes(zone)} onChange={() => toggleZone(zone)}
                disabled={!choice.zones.includes(zone) && (finalDraft.embroideries?.length ?? 0) >= maxGarmentEmbroideries} />
              <span>{embroideryZoneLabels[zone]}</span>
            </label>)}
          </fieldset>}
        </>)}
        {section('Talla y piezas', <>
          <Choices legend="Talla" name="size" options={plain(sizes)} value={draft.size as (typeof sizes)[number]} onChange={(size) => update({ size })} />
          <div className="field designer-quantity">
            <label htmlFor="designer-quantity">Piezas</label>
            <input id="designer-quantity" type="number" inputMode="numeric" min={1} max={500} value={draft.quantity} onChange={(event) => update({ quantity: event.target.value })} />
          </div>
        </>)}
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="button" onClick={review}>Pedir precio o guardar</button></div>
      </div>
    </div>
    {sending && <SendRequestDrawer client={client} slug={slug} shopName={shop.name} title="Tu diseño" requestId={requestId} canSave
      content={{ kind: 'custom', draft: finalDraft }} initialName={start?.name} initialNote={start?.note}
      summary={`${draft.garment}, talla ${draft.size}, ${draft.quantity} ${draft.quantity === '1' ? 'pieza' : 'piezas'}.`}
      onDone={(wasSent) => { setSent(wasSent); try { sessionStorage.removeItem(storageKey(slug)) } catch { /* Nada que limpiar. */ } }}
      onClose={() => {
        setSending(false)
        // Lo que sigue después de enviar es otra solicitud; un borrador guardado se sigue editando.
        if (sent) { setRequestId(crypto.randomUUID()); setSent(false) }
      }} />}
  </>
}

export function DesignerPage({ client }: { client: SupabaseClient }) {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const editing = params.get('solicitud')
  const [data, setData] = useState<{ shop: PublicShop; catalog: OrderCatalog; start?: { draft: Draft; name: string; note: string } } | null>()
  const [requestId] = useState(() => editing ?? crypto.randomUUID())
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    setFailed(false)
    Promise.all([
      loadPublicShop(client, slug, request.signal), loadShopMaterials(client, slug, request.signal),
      editing ? loadClientRequests(client, request.signal) : Promise.resolve([]),
    ]).then(([shop, catalog, requests]) => {
      if (request.signal.aborted) return
      const saved = requests.find((item) => item.id === editing && item.status === 'draft')
      setData(shop && catalog?.fabrics.length
        ? { shop, catalog, start: saved?.draft && { draft: saved.draft, name: saved.designName, note: saved.clientNote } } : null)
    }).catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, slug, editing, attempt])

  return <StorefrontLayout title="Diseña tu guayabera">
    {data ? <Designer client={client} slug={slug} shop={data.shop} catalog={data.catalog} initialRequestId={requestId} start={data.start} />
      : data === null ? <section className="card">
        <h1 tabIndex={-1} className="sr-only">Diseño no disponible</h1>
        <EmptyState message="Esta tienda no recibe diseños a medida por ahora." action={{ label: 'Ver tiendas', to: '/tiendas' }} />
      </section>
        : <LoadingData title="Diseña tu guayabera" failed={failed} retry={() => setAttempt((value) => value + 1)} />}
  </StorefrontLayout>
}
