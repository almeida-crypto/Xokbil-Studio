import { requestStatusLabels, requestTone, type ClientRequest, type RequestStatus, type ShopRequest } from '../domain/clients'
import { draftEmbroideries, embroideryZoneLabels } from '../domain/orders'
import { formatDay, money } from '../lib/format'

export function RequestTag({ status, label }: { status: RequestStatus; label?: string }) {
  return <span className="tag request-tag" data-tone={requestTone(status)}>{label ?? requestStatusLabels[status]}</span>
}

/** Qué se pidió y qué respondió la tienda. Lo usan la vista del cliente y la del negocio. */
export function RequestDetails({ request }: { request: ClientRequest | ShopRequest }) {
  const { draft, snapshot } = request
  const embroideries = draft ? draftEmbroideries(draft) : []
  return <>
    <dl className="client-facts">
      {draft && <>
        <div><dt>Prenda</dt><dd>{draft.garment} · Talla {draft.size}</dd></div>
        <div><dt>Tela</dt><dd>{snapshot.fabricName}</dd></div>
        <div><dt>Corte</dt><dd>Cuello {draft.collar.toLocaleLowerCase('es-MX')} · Manga {draft.sleeve.toLocaleLowerCase('es-MX')} · {draft.pockets}</dd></div>
        <div><dt>Alforzas por lado</dt><dd>{draft.frontPleats} al frente · {draft.backPleats} en espalda</dd></div>
        <div><dt>Bordado</dt><dd>{embroideries.length ? embroideries.map((item, index) => {
          const saved = snapshot.embroideries?.[index]
          return [embroideryZoneLabels[item.zone], saved?.designName, saved?.threadName].filter(Boolean).join(' · ')
        }).join(' / ') : 'Sin bordado'}</dd></div>
      </>}
      {request.kind === 'reserve' && <>
        <div><dt>Prenda</dt><dd>{snapshot.garment} · Talla {snapshot.size}</dd></div>
        <div><dt>Código</dt><dd>{snapshot.code}</dd></div>
        <div><dt>Tela</dt><dd>{snapshot.fabricName}</dd></div>
      </>}
      <div><dt>Piezas</dt><dd>{request.quantity}</dd></div>
    </dl>
    {snapshot.lines && <ul className="request-lines" aria-label="Prendas del pedido de mayoreo">
      {snapshot.lines.map((line) => <li key={line.code}>
        <span>{line.title ?? line.garment}<span className="meta">Talla {line.size} · {line.code}</span></span>
        <strong>{line.quantity} pza.</strong>
      </li>)}
    </ul>}
    {request.clientNote && <div className="workflow-card inset"><strong>Mensaje del cliente</strong><p className="product-description">{request.clientNote}</p></div>}
    {request.unitCents !== undefined && request.totalCents !== undefined && <dl className="client-facts request-quote">
      <div><dt>Precio por pieza</dt><dd>{money.format(request.unitCents / 100)}</dd></div>
      <div><dt>Total</dt><dd>{money.format(request.totalCents / 100)}</dd></div>
      <div><dt>Anticipo</dt><dd>{request.depositCents ? money.format(request.depositCents / 100) : 'Sin anticipo'}</dd></div>
      <div><dt>Resto al entregar</dt><dd>{money.format((request.totalCents - (request.depositCents ?? 0)) / 100)}</dd></div>
      {request.readyOn && <div><dt>Fecha de entrega</dt><dd>{formatDay(request.readyOn)}</dd></div>}
    </dl>}
    {request.shopNote && <div className="workflow-card inset"><strong>Nota de la tienda</strong><p className="product-description">{request.shopNote}</p></div>}
  </>
}
