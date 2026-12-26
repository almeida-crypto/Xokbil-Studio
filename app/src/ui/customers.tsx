import { useRef, useState } from 'react'
import { insertCustomer } from '../../../apis/customers'
import { parseCustomer } from '../../../front/src/domain/customers'
import { sizes, type Customer } from '../../../front/src/domain/orders'
import { matchesSearch } from '../../../front/src/lib/format'
import { useWorkshop } from '../lib/business'
import { success } from '../lib/feedback'
import { client } from '../lib/supabase'
import { useAction } from '../lib/useAction'
import { newId } from '../lib/webCrypto'
import { refreshWorkshop, useCustomers } from '../lib/workshop'
import { CustomerRow } from './business'
import { Choices, Field, LinkRow, Notice, plain, SearchBox, Sheet } from './form'
import { AppText, Button } from './kit'

export const customerMatches = (customer: Customer, query: string) => matchesSearch(`${customer.name} ${customer.phone}`, query)
  || (/^[\d\s()-]+$/.test(query) && customer.phone.includes(query.replace(/\D/g, '')))

export function NewCustomer({ name: initial = '', onSaved, onClose }: { name?: string; onSaved: (customer: Customer) => void; onClose: () => void }) {
  const { id: workshop } = useWorkshop()
  const [values, setValues] = useState({ name: initial, phone: '', usualSize: '' })
  // Reintentar los mismos datos no registra dos veces al cliente.
  const request = useRef<{ id: string; fingerprint: string }>(null)
  const { pending, error, setError, run } = useAction()
  const set = (field: keyof typeof values) => (value: string) => { setValues((current) => ({ ...current, [field]: value })); setError('') }

  function save() {
    const parsed = parseCustomer(values)
    if ('message' in parsed) return setError(parsed.message)
    const fingerprint = JSON.stringify(parsed)
    if (request.current?.fingerprint !== fingerprint) request.current = { id: newId(), fingerprint }
    const { id } = request.current
    void run('guardar', async () => {
      const customer = await insertCustomer(client, workshop, id, parsed)
      if (!customer) return setError('Ya existe un cliente con ese teléfono.')
      refreshWorkshop()
      success(`${customer.name} quedó en tus clientes.`)
      onSaved(customer)
    }, 'No pudimos guardar el cliente. Intenta de nuevo.')
  }

  return <Sheet open title="Nuevo cliente" onClose={onClose}>
    <Field label="Nombre" value={values.name} onChangeText={set('name')} autoCapitalize="words" maxLength={100} autoFocus={!initial} />
    <Field label="WhatsApp (10 dígitos, opcional)" value={values.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={20} hint="Sirve para enviarle sus tickets y avisarle de su pedido." />
    <Choices label="Talla habitual (opcional)" options={plain(sizes)} value={values.usualSize as (typeof sizes)[number]} onChange={(size) => set('usualSize')(values.usualSize === size ? '' : size)} />
    <Notice text={error} />
    <Button icon="check" label={pending ? 'Guardando…' : 'Guardar cliente'} busy={pending !== ''} onPress={save} />
  </Sheet>
}

/** Buscar un cliente o registrarlo sin salir de la venta. */
export function CustomerPicker({ required, onPick, onClose }: { required?: boolean; onPick: (customer?: Customer) => void; onClose: () => void }) {
  const { data, failed, retry } = useCustomers()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  if (adding) return <NewCustomer name={/\d/.test(query) ? '' : query.trim()} onSaved={onPick} onClose={() => setAdding(false)} />
  const rows = data?.filter((customer) => customerMatches(customer, query)).slice(0, 30) ?? []
  return <Sheet open title="Elegir cliente" onClose={onClose}>
    <SearchBox label="Buscar por nombre o teléfono" value={query} onChange={setQuery} />
    <Button kind="secondary" icon="plus" label="Nuevo cliente" onPress={() => setAdding(true)} />
    {!required && <LinkRow picture="venta" label="Público general" detail="Venta sin cliente registrado" onPress={() => onPick()} />}
    {rows.map((customer) => <CustomerRow key={customer.id} customer={customer} owedCents={0} onPress={() => onPick(customer)} />)}
    {data ? !rows.length && <AppText muted>Ningún cliente coincide.</AppText> : failed
      ? <Button kind="secondary" label="Reintentar" onPress={() => void retry()} /> : <AppText muted>Cargando clientes…</AppText>}
  </Sheet>
}
