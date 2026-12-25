import { router } from 'expo-router'
import { useMemo, useRef, useState } from 'react'
import { FlatList, RefreshControl, Share, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadCustomers } from '../../../../apis/customers'
import { paymentMethods, registerWorkshopSale, type PaymentMethod } from '../../../../apis/sales'
import type { FinishedGarment } from '../../../../front/src/domain/finishedGarments'
import { parseCents } from '../../../../front/src/domain/orders'
import { buildSalePayments, discountFrom, validateCart, type CartLine } from '../../../../front/src/domain/sales'
import { matchesSearch } from '../../../../front/src/lib/format'
import { useWorkshop, useWorkshopRemote } from '../../lib/business'
import { success } from '../../lib/feedback'
import { price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { Loading, refreshWorkshop, useGarments, withWorkshop } from '../../lib/workshop'
import { newId } from '../../lib/webCrypto'
import { GarmentRow } from '../../ui/business'
import { Card, Choices, Facts, Field, LinkRow, Notice, Page, plain, SearchBox, Sheet, Stepper, Toggle } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { Scanner } from '../../ui/Scanner'
import { space, useTheme } from '../../ui/theme'

type Done = { folio: string; totalCents: number; discountCents: number; changeCents: number; lines: { name: string; quantity: number; cents: number }[] }
type Entry = { item: FinishedGarment; quantity: number }

function CustomerPicker({ onPick, onClose }: { onPick: (id: string, name: string) => void; onClose: () => void }) {
  const { data, failed, retry } = useWorkshopRemote('clientes', (workshop, signal) => loadCustomers(client, workshop, signal))
  const [query, setQuery] = useState('')
  const rows = data?.filter((customer) => matchesSearch(`${customer.name} ${customer.phone}`, query)).slice(0, 30) ?? []
  return <Sheet open title="Elegir cliente" onClose={onClose}>
    <SearchBox label="Buscar por nombre o teléfono" value={query} onChange={setQuery} />
    <LinkRow label="Público general" onPress={() => onPick('', '')} />
    {rows.map((customer) => <LinkRow key={customer.id} label={customer.name} detail={customer.phone || undefined} onPress={() => onPick(customer.id, customer.name)} />)}
    {data ? !rows.length && <AppText muted>Ningún cliente coincide.</AppText> : failed
      ? <Button kind="secondary" label="Reintentar" onPress={() => void retry()} /> : <AppText muted>Cargando clientes…</AppText>}
  </Sheet>
}

function Checkout({ entries, onQuantity, onDone, onClose }: {
  entries: Entry[]; onQuantity: (id: string, quantity: number) => void; onDone: (sale: Done) => void; onClose: () => void
}) {
  const { id: workshop } = useWorkshop()
  const [customer, setCustomer] = useState({ id: '', name: '' })
  const [picking, setPicking] = useState(false)
  const [mode, setMode] = useState<'mxn' | 'pct'>('mxn')
  const [discount, setDiscount] = useState('')
  const [pay, setPay] = useState({ split: false, method1: 'Efectivo' as PaymentMethod, amount1: '', cash1: '', method2: 'Tarjeta' as PaymentMethod, cash2: '' })
  const request = useRef<{ id: string; fingerprint: string }>(null)
  const { pending, error, setError, run } = useAction()

  const lines: CartLine[] = entries.map(({ item, quantity }) => ({ itemId: item.id, quantity, unitCents: item.unitPriceCents, expectedStock: item.stock }))
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitCents, 0)
  const discountCents = discountFrom(discount, mode, subtotal)
  const valid = discountCents !== undefined && discountCents <= subtotal
  const total = valid ? subtotal - discountCents : subtotal
  const first = pay.split ? parseCents(pay.amount1) ?? 0 : total
  const payments = buildSalePayments(total, pay)
  const change = typeof payments === 'string' ? 0 : payments.reduce((sum, item) => sum + Math.max(0, (item.cashReceivedCents ?? item.amountCents) - item.amountCents), 0)
  const set = (patch: Partial<typeof pay>) => { setPay((current) => ({ ...current, ...patch })); setError('') }

  function charge() {
    const problem = validateCart(lines, new Map(entries.map(({ item }) => [item.id, item.stock])))
    if (problem) return setError(problem)
    if (!valid) return setError('Revisa el descuento: debe ser positivo y no superar el subtotal.')
    if (typeof payments === 'string') return setError(payments)
    const sale = { workshop, customerId: customer.id || null, lines, discountCents, payments }
    // Reintentar la misma venta usa el mismo identificador: nunca se cobra dos veces.
    const fingerprint = JSON.stringify(sale)
    if (request.current?.fingerprint !== fingerprint) request.current = { id: newId(), fingerprint }
    const { id: requestId } = request.current
    void run('cobrar', async () => {
      try {
        const folio = await registerWorkshopSale(client, { ...sale, requestId })
        success(`Venta ${folio} registrada.`)
        onDone({
          folio, totalCents: total, discountCents: valid ? discountCents : 0, changeCents: change,
          lines: entries.map(({ item, quantity }) => ({ name: `${item.title ?? item.garment}, talla ${item.size}`, quantity, cents: item.unitPriceCents * quantity })),
        })
      } finally {
        // Tanto si se vendió como si otra caja movió la existencia, el inventario cambió.
        refreshWorkshop()
      }
    }, 'No pudimos registrar la venta. Revisa tu conexión e intenta de nuevo.')
  }

  const cash = (label: string, value: string, onChange: (text: string) => void, due: number) =>
    <Field label={label} value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder={(due / 100).toFixed(2)} hint="Vacío si es el importe exacto." />
  if (picking) return <CustomerPicker onClose={() => setPicking(false)} onPick={(id, name) => { setCustomer({ id, name }); setPicking(false) }} />
  return <Sheet open title="Cobrar" onClose={onClose}>
    {entries.map(({ item, quantity }) => <View key={item.id} style={styles.line}>
      <View style={styles.fill}><AppText variant="strong">{item.title ?? item.garment}</AppText><AppText variant="small" muted>{item.code} · Talla {item.size} · {price(item.unitPriceCents)}</AppText></View>
      <Stepper label={item.code} value={quantity} max={item.stock} onChange={(value) => onQuantity(item.id, value)} />
    </View>)}
    <LinkRow icon="people" label="Cliente" value={customer.name || 'Público general'} onPress={() => setPicking(true)} />
    <Choices label="Descuento" options={[{ value: 'mxn', label: 'En pesos' }, { value: 'pct', label: 'En %' }]} value={mode} onChange={(value) => { setMode(value); setDiscount('') }} />
    <Field label={mode === 'mxn' ? 'Descuento (MXN)' : 'Descuento (%)'} value={discount} onChangeText={(text) => { setDiscount(text); setError('') }} keyboardType="decimal-pad" placeholder="0" />
    <Facts items={[['Subtotal', price(subtotal)], ['Descuento', valid && discountCents > 0 && `-${price(discountCents)}`], ['Total', price(total)]]} />
    {total > 0 && <>
      <Toggle label="Dividir en dos pagos" value={pay.split} onChange={(split) => set({ split, amount1: '', cash1: '', cash2: '' })} />
      <Choices label={pay.split ? 'Primer pago' : 'Forma de pago'} options={plain(paymentMethods)} value={pay.method1} onChange={(method1) => set({ method1, cash1: '' })} />
      {pay.split && <Field label="Importe del primer pago (MXN)" value={pay.amount1} onChangeText={(amount1) => set({ amount1 })} keyboardType="decimal-pad" />}
      {pay.method1 === 'Efectivo' && cash('Efectivo recibido (MXN)', pay.cash1, (cash1) => set({ cash1 }), first)}
      {pay.split && <>
        <Choices label={`Segundo pago: ${price(Math.max(0, total - first))}`} options={plain(paymentMethods)} value={pay.method2} onChange={(method2) => set({ method2, cash2: '' })} />
        {pay.method2 === 'Efectivo' && cash('Efectivo recibido (MXN)', pay.cash2, (cash2) => set({ cash2 }), Math.max(0, total - first))}
      </>}
      {change > 0 && <Notice tone="ok" text={`Cambio: ${price(change)}`} />}
    </>}
    <Notice text={error} />
    <Button icon="check" label={pending ? 'Registrando…' : `Cobrar ${price(total)}`} busy={pending !== ''} onPress={charge} />
  </Sheet>
}

function SaleScreen() {
  const { colors } = useTheme()
  const { name } = useWorkshop()
  const { data, failed, refreshing, refresh, retry } = useGarments()
  const [cart, setCart] = useState<ReadonlyMap<string, number>>(new Map())
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [scanning, setScanning] = useState(false)
  const [charging, setCharging] = useState(false)
  const [done, setDone] = useState<Done>()
  const cartNow = useRef(cart)
  cartNow.current = cart

  const entries = useMemo<Entry[]>(() => [...cart].flatMap(([id, quantity]) => {
    const item = data?.find((garment) => garment.id === id)
    return item ? [{ item, quantity }] : []
  }), [cart, data])

  function setQuantity(id: string, quantity: number) {
    const next = new Map(cartNow.current)
    if (quantity > 0) next.set(id, quantity)
    else next.delete(id)
    cartNow.current = next
    setCart(next)
    if (!next.size) setCharging(false)
  }

  function add(item: FinishedGarment): string {
    const quantity = cartNow.current.get(item.id) ?? 0
    if (item.stock <= 0) return `${item.code} está agotada.`
    if (quantity >= item.stock) return `No hay más piezas de ${item.code}: quedan ${item.stock}.`
    setQuantity(item.id, quantity + 1)
    return `${item.code}: ${quantity + 1} en la venta.`
  }

  function findCode(text: string): string {
    const code = text.trim().toLowerCase()
    const item = data?.find((garment) => garment.code.toLowerCase() === code)
    return item ? add(item) : `No hay una prenda con el código ${text.trim()}.`
  }

  if (done) {
    const ticket = [`${name}`, `Venta ${done.folio}`, '', ...done.lines.map((line) => `${line.quantity} x ${line.name}: ${price(line.cents)}`), '', ...done.discountCents > 0 ? [`Descuento: -${price(done.discountCents)}`] : [], `Total: ${price(done.totalCents)}`].join('\n')
    return <Page>
      <Card title={`Venta ${done.folio}`}>
        {done.lines.map((line) => <View key={line.name} style={styles.line}><AppText style={styles.fill}>{line.quantity} × {line.name}</AppText><AppText>{price(line.cents)}</AppText></View>)}
        <Facts items={[['Descuento', done.discountCents > 0 && `-${price(done.discountCents)}`], ['Total', price(done.totalCents)], ['Cambio', done.changeCents > 0 && price(done.changeCents)]]} />
      </Card>
      <Button icon="cart" label="Nueva venta" onPress={() => setDone(undefined)} />
      <Button kind="secondary" icon="share" label="Enviar comprobante" onPress={() => void Share.share({ message: ticket })} />
      <Button kind="secondary" label="Terminar" onPress={() => router.back()} />
      <AppText variant="small" muted>El ticket para imprimir está en Ventas, en la página web.</AppText>
    </Page>
  }
  if (!data) return <Loading failed={failed} retry={retry} />
  const rows = data.filter((item) => matchesSearch(`${item.code} ${item.title ?? ''} ${item.garment} ${item.size} ${item.fabricName} ${item.designName ?? ''}`, query))
  const pieces = entries.reduce((sum, entry) => sum + entry.quantity, 0)
  const total = entries.reduce((sum, entry) => sum + entry.quantity * entry.item.unitPriceCents, 0)
  return <View style={styles.fill}>
    <FlatList data={rows} keyExtractor={(item) => item.id} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" extraData={cart}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      ListHeaderComponent={<View style={styles.header}>
        <Button kind="secondary" icon="barcode" label="Escanear código" onPress={() => setScanning(true)} />
        <SearchBox label="Buscar código, prenda o talla" value={query} onChange={setQuery} onSubmit={() => { if (query.trim()) setNotice(findCode(query)) }} />
        {notice !== '' && <AppText variant="small" accessibilityLiveRegion="polite">{notice}</AppText>}
      </View>}
      renderItem={({ item }) => {
        const quantity = cart.get(item.id) ?? 0
        return <GarmentRow item={item} onPress={() => setNotice(add(item))} action={quantity > 0 && <AppText variant="small" color={colors.action} style={styles.bold}>{quantity} en la venta</AppText>} />
      }}
      ListEmptyComponent={<Message title={data.length ? 'Ninguna prenda coincide' : 'No hay prendas'} detail={data.length ? 'Revisa el código o la búsqueda.' : 'Agrega prendas en Inventario para poder venderlas.'} />} />
    {pieces > 0 && <SaleBar pieces={pieces} total={total} onPress={() => setCharging(true)} />}
    {scanning && <Scanner onCode={findCode} onClose={() => setScanning(false)} />}
    {charging && <Checkout entries={entries} onQuantity={setQuantity} onClose={() => setCharging(false)}
      onDone={(sale) => { setCharging(false); setCart(new Map()); setNotice(''); setQuery(''); setDone(sale) }} />}
  </View>
}

function SaleBar({ pieces, total, onPress }: { pieces: number; total: number; onPress: () => void }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + space.m }]}>
    <Button icon="cart" label={`Cobrar ${pieces} ${pieces === 1 ? 'pieza' : 'piezas'} · ${price(total)}`} onPress={onPress} />
  </View>
}
export default withWorkshop(SaleScreen, ['canSell'])

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bold: { fontWeight: '700' },
  header: { gap: space.m },
  list: { gap: space.m, padding: space.l, paddingBottom: space.xxl },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: StyleSheet.hairlineWidth },
})
