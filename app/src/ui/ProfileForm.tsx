import { useEffect, useState } from 'react'
import { loadAccountName } from '../../../apis/auth'
import { saveClientProfile } from '../../../apis/clients'
import { emptyClientProfile, parseClientProfile, type ClientProfile } from '../../../front/src/domain/clients'
import { sizes } from '../../../front/src/domain/orders'
import { client } from '../lib/supabase'
import { useAction } from '../lib/useAction'
import { Choices, Field, Notice, plain } from './form'
import { AppText, Button } from './kit'

/** Datos de contacto y medidas de quien compra. En modo breve pide solo lo necesario para enviar. */
export function ProfileForm({ initial, brief, submitLabel = 'Guardar', onSaved }: {
  initial: ClientProfile | null; brief?: boolean; submitLabel?: string; onSaved: (profile: ClientProfile) => void
}) {
  const [values, setValues] = useState(initial ?? emptyClientProfile)
  const [issue, setIssue] = useState<{ field: string; message: string }>()
  const { pending, error, run } = useAction()
  // La primera vez se propone el nombre de la cuenta para no escribirlo de nuevo.
  useEffect(() => {
    if (initial) return
    void loadAccountName(client).then((name) => setValues((current) => current.name ? current : { ...current, name })).catch(() => undefined)
  }, [initial])
  const set = (field: keyof ClientProfile) => (value: string) => { setValues((current) => ({ ...current, [field]: value })); setIssue(undefined) }
  const problem = (field: keyof ClientProfile) => issue?.field === field ? issue.message : undefined

  function save() {
    const parsed = parseClientProfile(values)
    if ('field' in parsed) return setIssue(parsed)
    void run('guardar', async () => {
      await saveClientProfile(client, parsed)
      onSaved({ ...values, name: parsed.name, phone: parsed.phone })
    }, 'No pudimos guardar tus datos. Intenta de nuevo.')
  }

  const measure = (field: 'chestCm' | 'lengthCm' | 'sleeveCm', label: string) => <Field label={label} value={values[field]} onChangeText={set(field)}
    keyboardType="decimal-pad" maxLength={6} error={problem(field)} />
  return <>
    <Field label="Nombre completo" value={values.name} onChangeText={set('name')} autoComplete="name" autoCapitalize="words" maxLength={100} error={problem('name')} />
    <Field label="Teléfono (10 dígitos)" value={values.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel-national" maxLength={20} error={problem('phone')} />
    <Choices label="Talla que usas" value={values.usualSize} onChange={set('usualSize')} options={[{ value: '', label: 'No sé' }, ...plain(sizes)]} />
    {!brief && <>
      {measure('chestCm', 'Contorno de pecho en cm (opcional)')}
      {measure('lengthCm', 'Largo de la prenda en cm (opcional)')}
      {measure('sleeveCm', 'Largo de manga en cm (opcional)')}
    </>}
    <AppText variant="small" muted>La tienda ve tu nombre y teléfono solo cuando le envías una solicitud.</AppText>
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : submitLabel} busy={pending !== ''} onPress={save} />
  </>
}
