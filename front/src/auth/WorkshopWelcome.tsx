import { useState, type FormEvent, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Link } from 'react-router-dom'
import { businessError } from '../../../apis/errors'
import { acceptWorkshopInvite, createWorkshop } from '../../../apis/workshops'
import {
  cleanInviteCode, formatInviteCode, isValidInviteCode, validateWorkshopName,
} from '../domain/account'
import { businessKinds, type BusinessKind } from '../domain/shops'
import { Icon } from '../ui/visuals'
import { AuthSplitLayout } from './AuthSplitLayout'

type WelcomeMode = 'create' | 'invite'

export function WorkshopWelcome({
  client,
  exitControl,
  onWorkshopJoined,
}: {
  client: SupabaseClient
  exitControl: ReactNode
  onWorkshopJoined: (workshopId: string) => void
}) {
  const [mode, setMode] = useState<WelcomeMode>('create')
  const [workshopName, setWorkshopName] = useState('')
  const [kind, setKind] = useState<BusinessKind>('maker')
  const [inviteCode, setInviteCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const issue = validateWorkshopName(workshopName)
    if (issue) {
      setError(issue)
      return
    }
    setPending(true)
    setError('')
    try {
      const workshopId = await createWorkshop(client, workshopName, kind)
      onWorkshopJoined(workshopId)
    } catch (failure) {
      setError(businessError(failure) ?? 'No pudimos registrar tu negocio. Intenta de nuevo en un momento.')
    } finally {
      setPending(false)
    }
  }

  async function handleAcceptInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!isValidInviteCode(inviteCode)) {
      setError('Escribe el código de invitación de 8 caracteres (sin 0/O ni 1/I).')
      return
    }
    setPending(true)
    setError('')
    try {
      const workshopId = await acceptWorkshopInvite(client, inviteCode)
      onWorkshopJoined(workshopId)
    } catch (failure) {
      setError(businessError(failure) ?? 'No pudimos validar el código de invitación. Revísalo e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  function switchMode(next: WelcomeMode) {
    setMode(next)
    setError('')
  }

  return <AuthSplitLayout title="Te damos la bienvenida" wide>
    <p className="secondary-text">
      Tu cuenta está lista. Registra tu negocio o entra al de tu equipo con un código de invitación.
    </p>

    <div className="welcome-mode-grid" role="tablist" aria-label="Cómo empezar">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'create'}
        className="welcome-mode-btn"
        onClick={() => switchMode('create')}
      >
        <Icon name="home" />
        <span>Registrar mi negocio</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'invite'}
        className="welcome-mode-btn"
        onClick={() => switchMode('invite')}
      >
        <Icon name="key" />
        <span>Tengo un código de invitación</span>
      </button>
    </div>

    {mode === 'create'
      ? <form className="workflow-card" onSubmit={(event) => void handleCreate(event)} noValidate>
        <fieldset className="invite-role-fieldset" disabled={pending}>
          <legend>¿Cómo trabaja tu negocio?</legend>
          {businessKinds.map((option) => <label key={option.value} className="invite-role-option">
            <input type="radio" name="businessKind" value={option.value} checked={kind === option.value}
              onChange={() => setKind(option.value)} />
            <span><strong>{option.label}</strong><span className="meta">{option.detail}</span></span>
          </label>)}
        </fieldset>
        <div className="field">
          <label htmlFor="welcome-workshop-name">Nombre del negocio</label>
          <input
            id="welcome-workshop-name"
            name="workshopName"
            type="text"
            maxLength={100}
            placeholder={kind === 'maker' ? 'Ej. Guayaberas Tekit' : 'Ej. Guayaberas del Centro'}
            value={workshopName}
            onChange={(event) => setWorkshopName(event.target.value)}
            disabled={pending}
            required
          />
          <span className="meta">Quedarás como Administración y podrás invitar a tu equipo desde Preferencias.</span>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Registrando…' : 'Registrar mi negocio'}
        </button>
      </form>
      : <form className="workflow-card" onSubmit={(event) => void handleAcceptInvite(event)} noValidate>
        <div className="field">
          <label htmlFor="welcome-invite-code">Código de invitación (8 caracteres)</label>
          <input
            id="welcome-invite-code"
            name="inviteCode"
            type="text"
            className="invite-code-input"
            maxLength={9}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="ABCD-EFGH"
            value={formatInviteCode(inviteCode)}
            onChange={(event) => setInviteCode(cleanInviteCode(event.target.value))}
            disabled={pending}
            required
          />
          <span className="meta">Pide el código a la persona de Administración de tu taller.</span>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Verificando código…' : 'Unirme al taller'}
        </button>
      </form>}

    <p className="welcome-client">¿Quieres comprar una guayabera? <Link className="text-link" to="/tiendas">Ver tiendas</Link></p>

    <div className="welcome-footer">
      {exitControl}
    </div>
  </AuthSplitLayout>
}
