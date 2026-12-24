import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { signOutLocal } from '../../../../apis/auth'
import { answerClientRequest, deleteClientAccount, loadClientProfile, loadClientRequests, rateClientRequest, uploadClientReceipt } from '../../../../apis/clients'
import { businessError } from '../../../../apis/errors'
import {
  checkReceipt, clientNextStep, clientStages, requestKindLabels, requestTitle, type ClientProfile, type ClientRequest, type RequestStatus,
} from '../../domain/clients'
import { shopWhatsAppUrl } from '../../domain/shops'
import { money } from '../../lib/format'
import { Drawer } from '../../ui/Drawer'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { RequestDetails, RequestTag } from '../../ui/RequestDetails'
import { RequestVisual } from '../../ui/RequestVisual'
import { Icon } from '../../ui/visuals'
import { ClientGate, useClientUser } from './ClientAuth'
import { ProfileForm } from './ProfileForm'
import { StorefrontLayout } from './StorefrontLayout'

/** Los mismos estados, dichos desde el lado de quien compra. */
const clientLabels: Partial<Record<RequestStatus, string>> = {
  sent: 'Enviada', quoted: 'Revisa el precio', accepted: 'Falta anticipo', receipt: 'Comprobante enviado', completed: 'Recibida', rejected: 'No disponible',
}
const label = (request: ClientRequest) => request.status === 'accepted' && !request.depositCents ? 'Aceptada' : clientLabels[request.status]

function StageTrack({ stage }: { stage: string }) {
  const current = clientStages.findIndex(([value]) => value === stage)
  return <ol className="stage-track" aria-label="Avance de tu pedido">
    {clientStages.map(([value, name], index) => <li key={value} data-done={index <= current || undefined} aria-current={index === current ? 'step' : undefined}>{name}</li>)}
  </ol>
}

function RequestPanel({ client, request, onChanged }: { client: SupabaseClient; request: ClientRequest; onChanged: (notice: string) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [stars, setStars] = useState(request.rating ?? 0)
  const [note, setNote] = useState(request.ratingNote)

  async function run(action: () => Promise<void>, notice: string, fallback: string) {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await action()
      onChanged(notice)
    } catch (failure) {
      setError(businessError(failure) ?? fallback)
    } finally {
      setPending(false)
    }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const check = checkReceipt(file)
    if ('message' in check) { setError(check.message); return }
    void run(() => uploadClientReceipt(client, request, file, check.extension), 'Comprobante enviado. La tienda lo revisará.', 'No pudimos subir tu comprobante. Intenta de nuevo.')
  }

  const canCancel = ['sent', 'quoted', 'accepted'].includes(request.status)
  return <div className="workflow-card">
    <div className="product-photo request-photo"><RequestVisual request={request} /></div>
    <p><RequestTag status={request.status} label={label(request)} /></p>
    <p>{clientNextStep(request)}</p>
    {request.stage && <StageTrack stage={request.stage} />}
    <RequestDetails request={request} />

    {request.status === 'draft' && <div className="form-actions">
      <button type="button" className="button button-secondary" disabled={pending}
        onClick={() => void run(() => answerClientRequest(client, request.id, 'discard'), 'Diseño borrado.', 'No pudimos borrar el diseño. Intenta de nuevo.')}>Borrar</button>
      {request.kind === 'custom' && <Link className="button" to={`/tienda/${encodeURIComponent(request.shopSlug)}/disenar?solicitud=${request.id}`}>Seguir diseñando</Link>}
    </div>}

    {request.status === 'quoted' && <button type="button" className="button" disabled={pending}
      onClick={() => void run(() => answerClientRequest(client, request.id, 'accept'), 'Aceptaste la cotización.', 'No pudimos aceptar la cotización. Intenta de nuevo.')}>
      <Icon name="check" />Aceptar precio y fecha</button>}

    {(request.status === 'accepted' || request.status === 'receipt') && Boolean(request.depositCents) && <section className="workflow-card inset" aria-labelledby="deposit-title">
      <h3 id="deposit-title">Anticipo de {money.format((request.depositCents ?? 0) / 100)}</h3>
      <p className="product-description">{request.paymentInfo || 'Pide a la tienda sus datos de pago.'}</p>
      <p className="meta">Transfiere desde tu banco y pon {request.folio} como concepto. Xokbil Studio no recibe ni guarda tu dinero.</p>
      <label className="button button-secondary file-button">
        <Icon name="export" />{pending ? 'Subiendo…' : request.hasReceipt ? 'Cambiar comprobante' : 'Subir comprobante'}
        <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={pending} onChange={upload} />
      </label>
    </section>}

    {request.status === 'completed' && <form className="workflow-card inset" onSubmit={(event) => {
      event.preventDefault()
      if (!stars) { setError('Elige de 1 a 5 estrellas.'); return }
      void run(() => rateClientRequest(client, request.id, stars, note), 'Gracias por tu opinión.', 'No pudimos guardar tu opinión. Intenta de nuevo.')
    }}>
      <fieldset className="size-picker"><legend>¿Cómo te fue con {request.shopName}?</legend>
        {[1, 2, 3, 4, 5].map((value) => <label key={value}>
          <input type="radio" name="stars" checked={stars === value} onChange={() => setStars(value)} />
          <span>{value}<span className="sr-only">{value === 1 ? ' estrella' : ' estrellas'}</span><Icon name="star" /></span>
        </label>)}
      </fieldset>
      <div className="field"><label htmlFor="rating-note">Comentario para la tienda (opcional)</label>
        <textarea id="rating-note" rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} /></div>
      <button type="submit" className="button" disabled={pending}>{request.rating ? 'Cambiar opinión' : 'Enviar opinión'}</button>
    </form>}

    {error && <p className="field-error" role="alert">{error}</p>}
    {request.shopWhatsapp && request.folio && <a className="button button-secondary" target="_blank" rel="noopener noreferrer"
      href={shopWhatsAppUrl(request.shopWhatsapp, `Hola, escribo por mi solicitud ${request.folio}.`)}><Icon name="share" />Escribir a la tienda</a>}
    {canCancel && (confirming ? <div className="workflow-card inset" role="group" aria-label="Confirmar cancelación">
      <p>¿Cancelar esta solicitud? Ya no se podrá reactivar.</p>
      <div className="preview-actions">
        <button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>Conservar</button>
        <button type="button" className="button" disabled={pending}
          onClick={() => void run(() => answerClientRequest(client, request.id, 'cancel'), 'Solicitud cancelada.', 'No pudimos cancelar. Intenta de nuevo.')}>Sí, cancelar</button>
      </div>
    </div> : <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>Cancelar solicitud</button>)}
  </div>
}

function DeleteAccount({ client, requests }: { client: SupabaseClient; requests: ClientRequest[] }) {
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const busy = requests.some(({ status }) => ['accepted', 'receipt', 'confirmed'].includes(status))

  async function remove() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await deleteClientAccount(client, requests)
      await signOutLocal(client).catch(() => undefined)
    } catch (failure) {
      setError(businessError(failure) ?? 'No pudimos eliminar tu cuenta. Intenta de nuevo.')
      setPending(false)
    }
  }

  return <section className="workflow-card inset" aria-labelledby="delete-title">
    <h3 id="delete-title">Eliminar mi cuenta</h3>
    <p>Se borran tus datos, medidas, diseños guardados, favoritas y comprobantes. Las tiendas conservan el registro de lo que ya te entregaron, sin tu nombre ni teléfono en las solicitudes. Si te hicieron un pedido a medida, tus datos siguen en su directorio de clientes.</p>
    {busy ? <p className="meta">Tienes pedidos en curso. Termínalos o cancélalos antes de eliminar tu cuenta.</p>
      : confirming ? <div className="preview-actions" role="group" aria-label="Confirmar eliminación">
        <button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>Conservar mi cuenta</button>
        <button type="button" className="button" disabled={pending} onClick={() => void remove()}>{pending ? 'Eliminando…' : 'Sí, eliminar para siempre'}</button>
      </div> : <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>Eliminar mi cuenta</button>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </section>
}

function ClientHome({ client }: { client: SupabaseClient }) {
  const [params, setParams] = useSearchParams()
  const vista = params.get('vista') ?? 'solicitudes'
  const [data, setData] = useState<{ requests: ClientRequest[]; profile: ClientProfile | null }>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const request = new AbortController()
    setFailed(false)
    Promise.all([loadClientRequests(client, request.signal), loadClientProfile(client, request.signal)])
      .then(([requests, profile]) => { if (!request.signal.aborted) setData({ requests, profile }) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [client, attempt])
  const reload = useCallback((text: string) => { setNotice(text); setAttempt((value) => value + 1) }, [])

  if (!data) return <LoadingData title="Mis guayaberas" failed={failed} retry={() => setAttempt((value) => value + 1)} />
  const open = data.requests.find(({ id }) => id === openId)
  const rows = data.requests.filter(({ status }) => (status === 'draft') === (vista === 'guardados'))
  const drafts = data.requests.filter(({ status }) => status === 'draft').length
  const tab = (value: string, text: string) => <button type="button" role="tab" className="tab-btn" aria-selected={vista === value}
    onClick={() => { setNotice(''); setParams(value === 'solicitudes' ? {} : { vista: value }) }}>{text}</button>

  return <>
    <div className="tab-bar" role="tablist" aria-label="Mis guayaberas">
      {tab('solicitudes', 'Solicitudes')}{tab('guardados', drafts ? `Guardados (${drafts})` : 'Guardados')}{tab('perfil', 'Mis datos')}
    </div>
    {notice && <p className="meta" role="status">{notice}</p>}
    {vista === 'perfil' ? <section className="card workflow-card client-profile">
      <h2>Mis datos y medidas</h2>
      <ProfileForm client={client} initial={data.profile} onSaved={(profile) => { setData({ ...data, profile }); setNotice('Datos guardados.') }} />
      <button type="button" className="button button-secondary" onClick={() => void signOutLocal(client).catch(() => setNotice('No se pudo cerrar la sesión. Intenta de nuevo.'))}>Cerrar sesión</button>
      <DeleteAccount client={client} requests={data.requests} />
    </section> : rows.length ? <ul className="request-list">
      {rows.map((request) => <li key={request.id}>
        <button type="button" className="request-card" onClick={() => setOpenId(request.id)}>
          <span className="request-thumb" aria-hidden="true"><RequestVisual request={request} /></span>
          <span className="request-card-body">
            <strong>{requestTitle(request)}</strong>
            <span className="meta">{[request.folio, requestKindLabels[request.kind], request.shopName].filter(Boolean).join(' · ')}</span>
            <span>{clientNextStep(request)}</span>
            <span className="shop-card-tags"><RequestTag status={request.status} label={label(request)} />
              {request.totalCents !== undefined && <span className="tag">{money.format(request.totalCents / 100)}</span>}</span>
          </span>
        </button>
      </li>)}
    </ul> : <section className="card"><EmptyState
      message={vista === 'guardados' ? 'Aún no guardas diseños.' : 'Aún no tienes solicitudes.'}
      detail="Entra a una tienda para diseñar, apartar una prenda o pedir por mayoreo." action={{ label: 'Ver tiendas', to: '/tiendas' }} /></section>}
    <Drawer open={Boolean(open)} title={open ? requestTitle(open) : 'Solicitud'}
      subtitle={open && [open.folio, open.shopName].filter(Boolean).join(' · ')} onClose={() => setOpenId('')}>
      {open && <RequestPanel key={`${open.id}:${open.status}`} client={client} request={open} onChanged={reload} />}
    </Drawer>
  </>
}

export function ClientHomePage({ client }: { client: SupabaseClient }) {
  const userId = useClientUser(client)
  return <StorefrontLayout title="Mis guayaberas">
    <div className="storefront-hero"><h1 tabIndex={-1}>Mis guayaberas</h1></div>
    {userId ? <ClientHome key={userId} client={client} /> : <section className="card">
      <ClientGate client={client} userId={userId} reason="Entra para ver tus diseños, solicitudes y tiendas favoritas.">{null}</ClientGate>
    </section>}
  </StorefrontLayout>
}
