import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { saveClientProfile } from '../../../../apis/clients'
import { businessError } from '../../../../apis/errors'
import { emptyClientProfile, parseClientProfile, type ClientProfile } from '../../domain/clients'
import { sizes } from '../../domain/orders'

/** Datos de contacto y medidas de quien compra. En modo breve pide solo lo necesario para enviar. */
export function ProfileForm({ client, initial, brief = false, submitLabel = 'Guardar', onSaved }: {
  client: SupabaseClient; initial: ClientProfile | null; brief?: boolean; submitLabel?: string; onSaved: (profile: ClientProfile) => void
}) {
  const [saving, setSaving] = useState(false)
  const [issue, setIssue] = useState<{ field?: string; message: string }>()
  const start = initial ?? emptyClientProfile

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const element = event.currentTarget
    const form = new FormData(element)
    const input = Object.fromEntries((Object.keys(emptyClientProfile) as (keyof ClientProfile)[])
      .map((field) => [field, String(form.get(field) ?? start[field])])) as ClientProfile
    const parsed = parseClientProfile(input)
    if ('field' in parsed) {
      setIssue(parsed)
      element.querySelector<HTMLElement>(`#cp-${parsed.field}`)?.focus()
      return
    }
    setIssue(undefined)
    setSaving(true)
    try {
      await saveClientProfile(client, parsed)
      onSaved({ ...input, name: parsed.name, phone: parsed.phone })
    } catch (failure) {
      setIssue({ message: businessError(failure) ?? 'No pudimos guardar tus datos. Intenta de nuevo.' })
    } finally {
      setSaving(false)
    }
  }

  const input = (field: keyof ClientProfile, label: string, extra: Record<string, unknown>) => <div className="field">
    <label htmlFor={`cp-${field}`}>{label}</label>
    <input id={`cp-${field}`} name={field} defaultValue={start[field]} aria-invalid={issue?.field === field || undefined}
      aria-describedby={issue?.field === field ? 'cp-error' : undefined} {...extra} />
  </div>

  return <form className="workflow-card" onSubmit={(event) => void submit(event)} noValidate>
    <div className="form-grid">
      {input('name', 'Nombre completo', { maxLength: 100, autoComplete: 'name' })}
      {input('phone', 'Teléfono (10 dígitos)', { type: 'tel', inputMode: 'tel', maxLength: 20, autoComplete: 'tel-national' })}
      <div className="field">
        <label htmlFor="cp-usualSize">Talla que usas (opcional)</label>
        <select id="cp-usualSize" name="usualSize" defaultValue={start.usualSize}>
          <option value="">No sé</option>
          {sizes.map((size) => <option key={size}>{size}</option>)}
        </select>
      </div>
      {!brief && <>
        {input('chestCm', 'Contorno de pecho en cm (opcional)', { inputMode: 'decimal', maxLength: 6 })}
        {input('lengthCm', 'Largo de la prenda en cm (opcional)', { inputMode: 'decimal', maxLength: 6 })}
        {input('sleeveCm', 'Largo de manga en cm (opcional)', { inputMode: 'decimal', maxLength: 6 })}
      </>}
    </div>
    <p className="meta">La tienda ve tu nombre y teléfono solo cuando le envías una solicitud.</p>
    {issue && <p id="cp-error" className="field-error" role="alert">{issue.message}</p>}
    <div className="form-actions"><button type="submit" className="button" disabled={saving}>{saving ? 'Guardando…' : submitLabel}</button></div>
  </form>
}
