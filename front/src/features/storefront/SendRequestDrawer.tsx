import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadClientProfile, saveClientRequest, type NewClientRequest } from '../../../../apis/clients'
import { businessError } from '../../../../apis/errors'
import { measuresText, type ClientProfile } from '../../domain/clients'
import { Drawer } from '../../ui/Drawer'
import { Icon } from '../../ui/visuals'
import { ClientGate, useClientUser } from './ClientAuth'
import { ProfileForm } from './ProfileForm'

type Content = NewClientRequest extends infer Request ? Request extends unknown ? Omit<Request, 'name' | 'note'> : never : never

/** Pasos para enviar: entrar, dejar nombre y teléfono, y confirmar. Nada se cobra aquí. */
export function SendRequestDrawer({ client, slug, shopName, title, summary, requestId, content, initialName = '', initialNote = '', canSave = false, onClose, onDone }: {
  client: SupabaseClient; slug: string; shopName: string; title: string; summary: string
  /** Se conserva entre reintentos para no duplicar la solicitud. */
  requestId: string
  content: Content
  initialName?: string; initialNote?: string
  /** Permite guardar sin enviar (diseños a medida). */
  canSave?: boolean
  onClose: () => void
  /** La solicitud quedó guardada o enviada: la siguiente usa otro identificador. */
  onDone: (sent: boolean) => void
}) {
  const userId = useClientUser(client)
  const [profile, setProfile] = useState<ClientProfile | null>()
  const [name, setName] = useState(initialName)
  const [note, setNote] = useState(initialNote)
  const [pending, setPending] = useState<'send' | 'save'>()
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ folio?: string }>()

  useEffect(() => {
    if (!userId) return
    const request = new AbortController()
    loadClientProfile(client, request.signal)
      .then((value) => { if (!request.signal.aborted) setProfile(value) })
      .catch(() => { if (!request.signal.aborted) setProfile(null) })
    return () => request.abort()
  }, [client, userId])

  async function submit(send: boolean) {
    if (pending) return
    setPending(send ? 'send' : 'save')
    setError('')
    try {
      const folio = await saveClientRequest(client, slug, requestId, { ...content, name, note } as NewClientRequest, send)
      setResult({ folio })
      onDone(send)
    } catch (failure) {
      setError(businessError(failure) ?? 'No pudimos guardar tu solicitud. Revisa tu conexión e intenta de nuevo.')
    } finally {
      setPending(undefined)
    }
  }

  const measures = content.kind === 'custom' && profile ? measuresText(profile) : ''
  const body = result ? <div className="workflow-card">
    <p className="auth-success-banner" role="status"><Icon name="check" />
      <span>{result.folio ? `Solicitud ${result.folio} enviada` : 'Diseño guardado'}</span></p>
    <p>{result.folio ? `${shopName} te confirmará precio y fecha. Revisa su respuesta en «Mis guayaberas».` : 'Lo encuentras en «Mis guayaberas» para seguir o enviarlo después.'}</p>
    <Link className="button" to={result.folio ? '/mis-guayaberas' : '/mis-guayaberas?vista=guardados'}>Ver mis guayaberas</Link>
  </div> : <ClientGate client={client} userId={userId} reason="Entra o crea tu cuenta gratis para continuar. Conservamos lo que ya elegiste.">
    {profile === undefined ? <p role="status">Cargando tus datos…</p>
      : profile === null ? <>
        <p>La tienda necesita saber a quién responder.</p>
        <ProfileForm client={client} initial={null} brief submitLabel="Continuar" onSaved={setProfile} />
      </> : <form className="workflow-card" onSubmit={(event) => { event.preventDefault(); void submit(true) }}>
        <p>{summary}</p>
        {content.kind === 'custom' && <div className="field">
          <label htmlFor="sr-name">Nombre del diseño (opcional)</label>
          <input id="sr-name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Para la boda" />
        </div>}
        <div className="field">
          <label htmlFor="sr-note">Mensaje para la tienda (opcional)</label>
          <textarea id="sr-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)}
            placeholder={content.kind === 'reserve' ? 'Ej. Paso el sábado' : 'Ej. La necesito para el 20 de enero'} />
          {measures && !note.includes(measures) && <button type="button" className="button button-secondary"
            onClick={() => setNote(`${note}${note ? '\n' : ''}${measures}`.slice(0, 500))}>Agregar mis medidas</button>}
        </div>
        <p className="meta">Se envía con tu nombre ({profile.name}) y tu teléfono ({profile.phone}). No pagas nada todavía.</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions">
          {canSave && <button type="button" className="button button-secondary" disabled={Boolean(pending)} onClick={() => void submit(false)}>
            {pending === 'save' ? 'Guardando…' : 'Guardar sin enviar'}</button>}
          <button type="submit" className="button" disabled={Boolean(pending)}>{pending === 'send' ? 'Enviando…' : 'Enviar solicitud'}</button>
        </div>
      </form>}
  </ClientGate>

  return <Drawer open title={title} subtitle={shopName} onClose={onClose}>{body}</Drawer>
}
