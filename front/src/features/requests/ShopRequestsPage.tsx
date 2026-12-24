import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  confirmShopRequest, deliverShopRequest, loadShopRequests, quoteShopRequest, receiptUrl, rejectShopRequest,
} from '../../../../apis/clients'
import { businessError, useWorkshopData, type DataProps } from '../../../../apis/errors'
import { parseRequestQuote, requestKindLabels, requestTitle, requestView, type RequestView, type ShopRequest } from '../../domain/clients'
import { parseCents } from '../../domain/orders'
import { shopWhatsAppUrl } from '../../domain/shops'
import { todayMerida } from '../../lib/csvDownload'
import { money } from '../../lib/format'
import { DataTable, type DataTableColumn } from '../../ui/DataTable'
import { Drawer } from '../../ui/Drawer'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { PageHeader } from '../../ui/PageHeader'
import { RequestDetails, RequestTag } from '../../ui/RequestDetails'
import { RequestVisual } from '../../ui/RequestVisual'
import { Icon } from '../../ui/visuals'

const views: Record<RequestView, { label: string; empty: string }> = {
  pending: { label: 'Por atender', empty: 'No hay solicitudes por atender.' },
  active: { label: 'En curso', empty: 'No hay solicitudes en curso.' },
  closed: { label: 'Cerradas', empty: 'Aún no hay solicitudes cerradas.' },
}

/** Estados que dependen del cliente se nombran como espera, no como pendiente del negocio. */
function shopLabel(request: ShopRequest) {
  if (request.status === 'quoted') return 'Esperando al cliente'
  if (request.status === 'accepted') return request.depositCents ? 'Esperando anticipo' : 'Falta confirmar'
  return undefined
}

function RequestPanel({ client, workshop, request, onChanged }: DataProps & { request: ShopRequest; onChanged: (notice: string) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [back, setBack] = useState(false)
  const [method, setMethod] = useState('Efectivo')
  const { status, kind } = request
  const restCents = (request.totalCents ?? 0) - (request.depositCents ?? 0)

  async function run(action: () => Promise<string>, fallback: string) {
    if (pending) return
    setPending(true)
    setError('')
    try {
      onChanged(await action())
    } catch (failure) {
      setError(businessError(failure) ?? fallback)
    } finally {
      setPending(false)
    }
  }

  function quote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    const parsed = parseRequestQuote({ unitPrice: text('unitPrice'), deposit: text('deposit'), readyOn: text('readyOn') }, request.quantity, todayMerida())
    if ('field' in parsed) {
      setError(parsed.message)
      event.currentTarget.querySelector<HTMLElement>(`#rq-${parsed.field}`)?.focus()
      return
    }
    void run(async () => {
      await quoteShopRequest(client, workshop, request.id, { ...parsed, note: text('note') })
      return `Cotización de ${request.folio} enviada.`
    }, 'No pudimos enviar la cotización. Intenta de nuevo.')
  }

  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '')
    void run(async () => {
      await rejectShopRequest(client, workshop, request.id, reason)
      return `Rechazaste ${request.folio}.`
    }, 'No pudimos rechazar la solicitud. Intenta de nuevo.')
  }

  function deliver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const received = parseCents(String(new FormData(event.currentTarget).get('received') ?? ''))
    if (restCents > 0 && method === 'Efectivo' && (received === undefined || received < restCents)) {
      setError('El efectivo recibido debe cubrir el resto.')
      return
    }
    void run(async () => {
      const folio = await deliverShopRequest(client, workshop, request.id, method, method === 'Efectivo' ? received ?? null : null)
      return `Entregada. Se registró la venta ${folio}.`
    }, 'No pudimos registrar la entrega. Intenta de nuevo.')
  }

  async function openReceipt() {
    if (!request.receiptPath) return
    // La ventana se abre antes de pedir el enlace para que el navegador no la bloquee.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    try {
      const url = await receiptUrl(client, request.receiptPath)
      if (tab) tab.location.href = url
      else window.location.assign(url)
    } catch {
      tab?.close()
      setError('No pudimos abrir el comprobante. Intenta de nuevo.')
    }
  }

  const canReject = ['sent', 'quoted', 'accepted', 'receipt'].includes(status) || (status === 'confirmed' && kind !== 'custom')
  const canConfirm = status === 'receipt' || (status === 'accepted' && !request.depositCents)
  return <div className="workflow-card">
    <div className="product-photo request-photo"><RequestVisual request={request} back={back} /></div>
    {request.draft && <div className="preview-actions" role="group" aria-label="Cara de la prenda">
      <button type="button" className="button button-secondary" aria-pressed={!back} onClick={() => setBack(false)}>Frente</button>
      <button type="button" className="button button-secondary" aria-pressed={back} onClick={() => setBack(true)}>Espalda</button>
    </div>}
    <p><RequestTag status={status} label={shopLabel(request)} /></p>
    <section className="workflow-card inset" aria-labelledby="contact-title">
      <h3 id="contact-title">{request.contactName}</h3>
      {request.snapshot.businessName && <p className="meta">Negocio: {request.snapshot.businessName}</p>}
      {request.contactPhone && <a className="button button-secondary" target="_blank" rel="noopener noreferrer"
        href={shopWhatsAppUrl(request.contactPhone, `Hola, ${request.contactName}. Te escribo por tu solicitud ${request.folio}.`)}>
        <Icon name="share" />WhatsApp {request.contactPhone}</a>}
    </section>
    <RequestDetails request={request} />
    {request.closedReason && <p>Motivo: {request.closedReason}</p>}
    {request.orderFolio && <Link className="button" to={`/pedidos/${encodeURIComponent(request.orderFolio)}`}>Ver pedido {request.orderFolio}</Link>}
    {request.saleFolio && <p className="meta">Venta registrada: {request.saleFolio}</p>}
    {request.rating !== undefined && <p>Calificación: {request.rating} de 5{request.ratingNote && ` · «${request.ratingNote}»`}</p>}

    {(status === 'sent' || status === 'quoted') && <form className="workflow-card inset" onSubmit={quote} noValidate>
      <h3>{status === 'sent' ? 'Confirmar precio y fecha' : 'Cambiar cotización'}</h3>
      <div className="form-grid">
        <div className="field"><label htmlFor="rq-unitPrice">Precio por pieza (MXN)</label>
          <input id="rq-unitPrice" name="unitPrice" inputMode="decimal" defaultValue={((request.unitCents ?? request.snapshot.unitCents) ?? 0) / 100 || ''} /></div>
        <div className="field"><label htmlFor="rq-deposit">Anticipo (MXN)</label>
          <input id="rq-deposit" name="deposit" inputMode="decimal" defaultValue={(request.depositCents ?? 0) / 100} /></div>
        <div className="field"><label htmlFor="rq-readyOn">Fecha de entrega</label>
          <input id="rq-readyOn" name="readyOn" type="date" min={todayMerida()} defaultValue={request.readyOn ?? ''} /></div>
      </div>
      <div className="field"><label htmlFor="rq-note">Nota para el cliente (opcional)</label>
        <textarea id="rq-note" name="note" rows={2} maxLength={500} defaultValue={request.shopNote} /></div>
      <button type="submit" className="button" disabled={pending}>{pending ? 'Enviando…' : status === 'sent' ? 'Enviar cotización' : 'Actualizar cotización'}</button>
    </form>}

    {request.receiptPath && <button type="button" className="button button-secondary" onClick={() => void openReceipt()}><Icon name="eye" />Ver comprobante</button>}
    {canConfirm && <div className="workflow-card inset">
      <p>{request.depositCents ? `Confirma solo cuando veas ${money.format(request.depositCents / 100)} en tu cuenta. Una captura no garantiza el pago.` : 'Tu cliente ya aceptó y no hay anticipo.'}</p>
      <button type="button" className="button" disabled={pending} onClick={() => void run(async () => {
        const folio = await confirmShopRequest(client, workshop, request.id)
        return kind === 'custom' ? `Se creó el pedido ${folio}.` : `${folio} confirmada. Falta entregarla.`
      }, 'No pudimos confirmar la solicitud. Intenta de nuevo.')}><Icon name="check" />{pending ? 'Confirmando…' : request.depositCents ? 'Recibí el anticipo' : 'Confirmar'}</button>
    </div>}

    {status === 'confirmed' && kind !== 'custom' && <form className="workflow-card inset" onSubmit={deliver} noValidate>
      <h3>Entregar y registrar venta</h3>
      <p>Resto por cobrar: <strong>{money.format(restCents / 100)}</strong></p>
      {restCents > 0 && <div className="form-grid">
        <div className="field"><label htmlFor="rq-method">Forma de pago</label>
          <select id="rq-method" value={method} onChange={(event) => setMethod(event.target.value)}>
            {['Efectivo', 'Tarjeta', 'Transferencia'].map((option) => <option key={option}>{option}</option>)}
          </select></div>
        {method === 'Efectivo' && <div className="field"><label htmlFor="rq-received">Efectivo recibido (MXN)</label>
          <input id="rq-received" name="received" inputMode="decimal" defaultValue={restCents / 100} /></div>}
      </div>}
      <button type="submit" className="button" disabled={pending}>{pending ? 'Registrando…' : 'Entregar'}</button>
    </form>}

    {error && <p className="field-error" role="alert">{error}</p>}
    {canReject && (rejecting ? <form className="workflow-card inset" onSubmit={reject}>
      <div className="field"><label htmlFor="rq-reason">Motivo para tu cliente</label>
        <textarea id="rq-reason" name="reason" rows={2} maxLength={300} required /></div>
      {(status === 'receipt' || status === 'confirmed') && Boolean(request.depositCents) && <p className="field-error">Si ya recibiste el anticipo, devuélvelo directamente a tu cliente.</p>}
      <div className="preview-actions">
        <button type="button" className="button button-secondary" onClick={() => setRejecting(false)}>Volver</button>
        <button type="submit" className="button" disabled={pending}>Rechazar solicitud</button>
      </div>
    </form> : <button type="button" className="button button-secondary" onClick={() => setRejecting(true)}>Rechazar</button>)}
  </div>
}

export function ShopRequestsPage({ client, workshop }: DataProps) {
  const { data, failed, retry } = useWorkshopData(client, workshop, loadShopRequests)
  const [view, setView] = useState<RequestView>('pending')
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')

  if (!data) return <LoadingData title="Solicitudes de clientes" failed={failed} retry={retry} />
  const rows = data.filter((row) => requestView(row) === view)
  const open = data.find(({ id }) => id === openId)
  const columns: DataTableColumn<ShopRequest>[] = [
    { key: 'thumb', header: 'Vista', width: '56px', mobileRole: 'thumb', render: (row) => <span className="table-thumb" aria-hidden="true"><RequestVisual request={row} /></span> },
    { key: 'title', header: 'Solicitud', mobileRole: 'primary', render: (row) => <div className="table-cell-stack">
      <strong>{requestTitle(row)}</strong><span className="meta">{row.folio} · {requestKindLabels[row.kind]} · {row.quantity} pza.</span></div> },
    { key: 'client', header: 'Cliente', mobileRole: 'meta', render: (row) => row.snapshot.businessName ? `${row.contactName} (${row.snapshot.businessName})` : row.contactName },
    { key: 'status', header: 'Estado', width: '170px', mobileRole: 'status', render: (row) => <RequestTag status={row.status} label={shopLabel(row)} /> },
    { key: 'open', header: 'Acción', width: '110px', mobileRole: 'action', render: (row) =>
      <button type="button" className="button button-secondary" aria-label={`Abrir ${row.folio}`} onClick={() => { setNotice(''); setOpenId(row.id) }}>Abrir</button> },
  ]

  return <>
    <PageHeader title="Solicitudes de clientes" subtitle="Diseños a medida, apartados y mayoreo que llegan desde tu catálogo." />
    <div className="tab-bar" role="tablist" aria-label="Solicitudes por estado">
      {(Object.keys(views) as RequestView[]).map((key) => {
        const count = data.filter((row) => requestView(row) === key).length
        return <button key={key} type="button" role="tab" className="tab-btn" aria-selected={view === key} onClick={() => setView(key)}>{views[key].label}{count ? ` (${count})` : ''}</button>
      })}
    </div>
    {notice && <p className="meta" role="status">{notice}</p>}
    <section className="data-surface" aria-label={views[view].label}>
      <DataTable rows={rows} getRowKey={(row) => row.id} columns={columns} caption={`Solicitudes: ${views[view].label}`}
        empty={<EmptyState message={views[view].empty} detail={data.length ? undefined : 'Activa las solicitudes en Mi catálogo para empezar a recibirlas.'} />} />
    </section>
    <Drawer open={Boolean(open)} title={open ? requestTitle(open) : 'Solicitud'} subtitle={open && `${open.folio} · ${requestKindLabels[open.kind]}`} onClose={() => setOpenId('')}>
      {open && <RequestPanel key={`${open.id}:${open.status}`} client={client} workshop={workshop} request={open}
        onChanged={(text) => { setNotice(text); setOpenId(''); retry() }} />}
    </Drawer>
  </>
}
