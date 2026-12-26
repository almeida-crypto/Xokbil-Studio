import { useId, useState, type FormEvent } from 'react'
import { shopWhatsAppUrl } from '../domain/shops'
import { ticketPhone } from '../domain/tickets'
import { Icon } from './visuals'

/** Abre WhatsApp con el ticket escrito para el número del cliente. Quien atiende lo revisa y lo envía. */
export function SendTicket({ phone = '', text }: { phone?: string; text: string }) {
  const id = useId()
  const [value, setValue] = useState(phone)
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const digits = ticketPhone(value)
    if (!digits) return setError('Escribe el teléfono del cliente con 10 dígitos.')
    window.open(shopWhatsAppUrl(digits, text), '_blank', 'noopener')
  }

  return <form className="send-ticket no-print" onSubmit={submit} noValidate>
    <div className="field">
      <label htmlFor={id}>WhatsApp del cliente (10 dígitos)</label>
      <input id={id} type="tel" inputMode="tel" autoComplete="off" maxLength={20} value={value} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined} onChange={(event) => { setValue(event.target.value); setError('') }} />
      {error && <p id={`${id}-error`} className="field-error" role="alert">{error}</p>}
    </div>
    <button type="submit" className="button button-secondary"><Icon name="share" />Enviar ticket por WhatsApp</button>
  </form>
}
