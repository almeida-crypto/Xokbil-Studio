import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadInventory } from '../../../../apis/inventory'
import { confirmWorkshopOrder, loadGarmentTemplates, orderConfirmation, toDraft } from '../../../../apis/orders'
import { loadPriceList, loadQuoteFabricCosts } from '../../../../apis/quotes'
import { blankDraft, quoteOrder, type Customer, type Draft, type Order } from '../../../../front/src/domain/orders'
import { suggestPrice, type PriceList } from '../../../../front/src/domain/quotes'
import { orderTicketText } from '../../../../front/src/domain/tickets'
import { useWorkshop, useWorkshopRemote } from '../../lib/business'
import { success } from '../../lib/feedback'
import { price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { newId } from '../../lib/webCrypto'
import { Loading, refreshWorkshop, useCustomers, useSettings, withWorkshop } from '../../lib/workshop'
import { Avatar } from '../../ui/business'
import { CustomerPicker } from '../../ui/customers'
import { DesignOptions, DesignPreview, useDesign } from '../../ui/Designer'
import { Actions, Card, Facts, Field, Notice, Page, Toggle } from '../../ui/form'
import { AppText, Button, Chip, Message, Touchable } from '../../ui/kit'
import { DoneMark } from '../../ui/motion'
import { Picture, type PictureName } from '../../ui/Picture'
import { SendTicket } from '../../ui/SendTicket'
import { radius, space, useTheme } from '../../ui/theme'

type Step = 'cliente' | 'prenda' | 'corte' | 'bordado' | 'cuenta'
const steps: { value: Step; label: string; picture: PictureName }[] = [
  { value: 'cliente', label: 'Cliente', picture: 'clientes' }, { value: 'prenda', label: 'Prenda', picture: 'tela' }, { value: 'corte', label: 'Corte', picture: 'tijeras' },
  { value: 'bordado', label: 'Bordado', picture: 'bordado' }, { value: 'cuenta', label: 'Cuenta', picture: 'dinero' },
]

/** Telas, bordados, plantillas y precios del taller. */
function useOrderCatalog() {
  return useWorkshopRemote('captura', async (workshop, signal) => {
    const [materials, templates, prices, costs] = await Promise.all([
      loadInventory(client, workshop, signal), loadGarmentTemplates(client, workshop, signal),
      // Sin lista de precios el pedido se captura igual; solo falta la sugerencia.
      loadPriceList(client, workshop, signal).catch((): PriceList | null => null),
      loadQuoteFabricCosts(client, workshop).catch((): Record<string, number> => ({})),
    ])
    const catalog = {
      ...materials,
      fabrics: materials.fabrics.map((item) => ({ ...item, costPerMeterCents: costs[item.id] ?? 0 })),
      embroideries: materials.embroideries.map((item) => ({ ...item, blocks: item.dstInfo?.blocks, stitches: item.dstInfo?.stitches, widthMm: item.dstInfo?.widthMm, heightMm: item.dstInfo?.heightMm })),
    }
    const presets = templates.map((item) => ({ name: item.name, draft: toDraft({ ...item.configuration, fabricId: item.fabric_id ?? catalog.fabrics[0]?.id, embroideries: [] }) }))
    return { catalog, presets, prices }
  })
}
type Loaded = NonNullable<ReturnType<typeof useOrderCatalog>['data']>

function StepBar({ step, onStep }: { step: number; onStep: (index: number) => void }) {
  const { colors } = useTheme()
  return <View style={styles.steps} accessibilityLabel={`Paso ${step + 1} de ${steps.length}: ${steps[step].label}`}>
    {steps.map(({ value, label, picture }, index) => {
      const active = index === step
      return <View key={value} style={styles.fill}><Touchable accessibilityRole="button" accessibilityLabel={`${label}${index < step ? ', completo' : ''}`} accessibilityState={{ selected: active, disabled: index >= step }}
        disabled={index >= step} onPress={() => onStep(index)} style={styles.step}>
        <View style={[styles.stepArt, { backgroundColor: active || index < step ? colors.rowSelected : colors.surfaceMuted, borderColor: active ? colors.action : 'transparent' }]}>
          <View style={{ opacity: index > step ? 0.45 : 1 }}><Picture name={picture} size={28} /></View>
        </View>
        <AppText variant="small" numberOfLines={1} color={active ? colors.action : colors.muted} style={{ fontSize: 12, fontWeight: active ? '700' : '500' }}>{label}</AppText>
      </Touchable></View>
    })}
  </View>
}

function OrderForm({ data: { catalog, presets, prices }, initial }: { data: Loaded; initial?: Customer }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { id: workshop, name } = useWorkshop()
  const { data: settings } = useSettings()
  const sized = (draft: Draft, person?: Customer): Draft => ({ ...draft, size: person?.usualSize || draft.size })
  const [customer, setCustomer] = useState(initial)
  const [picking, setPicking] = useState(false)
  const [step, setStep] = useState(initial ? 1 : 0)
  const design = useDesign(catalog, sized({ ...blankDraft, frontPleats: '8', backPleats: '8' }, initial))
  const [money, setMoney] = useState({ price: '', deposit: '0', approved: false })
  const [done, setDone] = useState<Order>()
  // Reintentar el mismo pedido no lo registra dos veces.
  const request = useRef<{ id: string; fingerprint: string }>(null)
  const { pending, error, setError, run } = useAction()
  const { finalDraft } = design
  const fabric = catalog.fabrics.find(({ id }) => id === finalDraft.fabricId)

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (done || step === 0) return false
      setStep(step - 1)
      return true
    })
    return () => back.remove()
  }, [step, done])

  const suggested = useMemo(() => {
    if (!prices || !fabric) return undefined
    try {
      return suggestPrice(finalDraft, prices, { id: fabric.id, cost_per_meter_cents: fabric.costPerMeterCents },
        catalog.embroideries.map((item) => ({ id: item.id, stitch_count: item.stitches ?? null }))).unitPriceCents || undefined
    } catch {
      return undefined
    }
  }, [finalDraft, prices, fabric, catalog.embroideries])

  function choose(person?: Customer) {
    setPicking(false)
    if (!person) return setError('Un pedido a medida necesita un cliente registrado.')
    setError('')
    setCustomer(person)
    if (person.usualSize) design.update({ size: person.usualSize })
  }

  function next() {
    const { value } = steps[step]
    if (value === 'cliente' && !customer) return setError('Elige o registra al cliente del pedido.')
    const issue = value === 'prenda' ? design.issue([0]) : value === 'corte' ? design.issue([1]) : value === 'bordado' ? design.issue() : ''
    design.setError(issue)
    if (issue) return
    setError('')
    if (value === 'bordado' && !money.price && suggested) setMoney((current) => ({ ...current, price: (suggested / 100).toFixed(2) }))
    if (value === 'cuenta') return save()
    setStep(step + 1)
  }

  const quote = quoteOrder(finalDraft.quantity, money.price, money.deposit)
  function save() {
    if (!customer) return setStep(0)
    if ('field' in quote) return setError(quote.message)
    if (!money.approved) return setError('Confirma que el cliente revisó la prenda y el precio.')
    void run('guardar', async () => {
      const input = orderConfirmation(workshop, customer.id, finalDraft, money.price, money.deposit)
      const fingerprint = JSON.stringify(input)
      if (request.current?.fingerprint !== fingerprint) request.current = { id: newId(), fingerprint }
      const folio = await confirmWorkshopOrder(client, { ...input, p_request: request.current.id })
      const now = new Date().toISOString()
      refreshWorkshop()
      success(`Pedido ${folio} registrado.`)
      setDone({
        id: folio, customer: customer.name, customerId: customer.id, customerPhone: customer.phone, stage: 'Pendiente', balance: quote.balanceCents / 100,
        garment: `${finalDraft.garment} · ${finalDraft.quantity} ${finalDraft.quantity === '1' ? 'pieza' : 'piezas'}`, specs: [`Talla ${finalDraft.size}`, fabric?.name, design.design?.name].filter(Boolean).join(' · '),
        sale: { draft: finalDraft, approvedAt: now, totalCents: quote.totalCents, payments: quote.depositCents ? [{ cents: quote.depositCents, at: now, kind: 'Anticipo' }] : [] },
      })
    }, 'No pudimos registrar el pedido. Revisa tu conexión e intenta de nuevo.')
  }

  if (done) return <Page>
    <DoneMark />
    <AppText variant="display" accessibilityRole="header" style={styles.center}>Pedido registrado</AppText>
    <Card title={done.id}>
      <Facts items={[['Cliente', done.customer], ['Prenda', done.garment], ['Detalle', done.specs], ['Total', price(done.sale?.totalCents ?? 0)], ['Saldo', price(Math.round(done.balance * 100))]]} />
    </Card>
    <SendTicket phone={done.customerPhone} text={orderTicketText(name, done, settings?.ticketFooter)} />
    <Button icon="orders" label="Ver pedido" onPress={() => router.replace({ pathname: '/negocio/pedido/[folio]', params: { folio: done.id } })} />
    <Button kind="secondary" label="Terminar" onPress={() => router.back()} />
  </Page>

  const { value: current } = steps[step]
  const message = error || design.error
  return <View style={styles.fill}>
    <StepBar step={step} onStep={(index) => { setError(''); design.setError(''); setStep(index) }} />
    {current !== 'cliente' && current !== 'cuenta' && <DesignPreview design={design} catalog={catalog} share={0.27} />}
    <ScrollView key={current} style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {current === 'cliente' && (customer ? <Card>
        <View style={styles.customer}><Avatar name={customer.name} size={72} />
          <AppText variant="title" style={styles.center}>{customer.name}</AppText>
          <AppText muted>{[customer.phone || 'Sin teléfono', customer.usualSize && `Talla ${customer.usualSize}`].filter(Boolean).join(' · ')}</AppText></View>
        <Button kind="secondary" icon="people" label="Cambiar cliente" onPress={() => setPicking(true)} />
      </Card> : <>
        <Message picture="clientes" title="¿Para quién es la guayabera?" detail="Elige a tu cliente o regístralo. Así guardas su talla y le envías su ticket." />
        <Button icon="people" label="Elegir o registrar cliente" onPress={() => setPicking(true)} />
      </>)}
      {current === 'prenda' && <>
        {presets.length > 0 && <View style={styles.group}><AppText variant="strong">Empezar de una plantilla</AppText>
          <View style={styles.wrap}>{presets.map((preset) => <Chip key={preset.name} label={preset.name} picture="prenda" selected={false}
            onPress={() => design.update({ ...preset.draft, size: finalDraft.size, quantity: finalDraft.quantity })} />)}</View></View>}
        <DesignOptions design={design} catalog={catalog} part="tela" />
        <DesignOptions design={design} catalog={catalog} part="talla" />
      </>}
      {current === 'corte' && <DesignOptions design={design} catalog={catalog} part="corte" exact />}
      {current === 'bordado' && (catalog.embroideries.length && catalog.threads.length ? <DesignOptions design={design} catalog={catalog} part="bordado" />
        : <AppText muted>Agrega bordados e hilos en la página web para poder elegirlos. Puedes continuar sin bordado.</AppText>)}
      {current === 'cuenta' && <>
        <Card title="Resumen" picture="pedido">
          <Facts items={[['Cliente', customer?.name], ['Prenda', finalDraft.garment], ['Talla', finalDraft.size], ['Piezas', finalDraft.quantity], ['Tela', fabric?.name],
            ['Corte', [finalDraft.collar, `manga ${finalDraft.sleeve.toLowerCase()}`, finalDraft.pockets.toLowerCase()].join(', ')], ['Bordado', design.design?.name ?? 'Sin bordado']]} />
        </Card>
        <Card title="Cuenta" picture="dinero">
          <Field label="Precio por prenda (MXN)" value={money.price} keyboardType="decimal-pad" onChangeText={(text) => { setMoney({ ...money, price: text, approved: false }); setError('') }} />
          {suggested !== undefined && <Button kind="secondary" icon="tag" label={`Usar sugerido: ${price(suggested)}`} onPress={() => { setMoney({ ...money, price: (suggested / 100).toFixed(2), approved: false }); setError('') }} />}
          <Field label="Anticipo (MXN)" value={money.deposit} keyboardType="decimal-pad" selectTextOnFocus onChangeText={(text) => { setMoney({ ...money, deposit: text, approved: false }); setError('') }} />
          {'totalCents' in quote && <Facts items={[['Total', price(quote.totalCents)], ['Saldo', price(quote.balanceCents)]]} />}
          <Toggle label="El cliente aprobó la prenda y el precio" value={money.approved} onChange={(approved) => { setMoney({ ...money, approved }); setError('') }} />
        </Card>
      </>}
    </ScrollView>
    <View style={[styles.bar, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <Notice text={message} />
      <Actions>
        {step > 0 && <View style={styles.previous}><Button kind="secondary" icon="back" label="Atrás" disabled={pending !== ''} onPress={() => { setError(''); design.setError(''); setStep(step - 1) }} /></View>}
        <View style={styles.next}><Button icon={current === 'cuenta' ? 'check' : undefined} label={pending ? 'Guardando…' : current === 'cuenta' ? 'Registrar pedido' : 'Continuar'} busy={pending !== ''} onPress={next} /></View>
      </Actions>
    </View>
    {picking && <CustomerPicker required onClose={() => setPicking(false)} onPick={choose} />}
  </View>
}

function NewOrderScreen() {
  const { cliente } = useLocalSearchParams<{ cliente?: string }>()
  const catalog = useOrderCatalog()
  const customers = useCustomers()
  // Una recarga en segundo plano no reinicia lo que ya se capturó.
  const frozen = useRef<Loaded>(null)
  frozen.current ??= catalog.data ?? null
  if (!frozen.current || (cliente && !customers.data)) {
    return <Loading failed={catalog.failed || Boolean(cliente && customers.failed)} retry={() => { void catalog.retry(); void customers.retry() }} />
  }
  if (!frozen.current.catalog.fabrics.length) return <Message picture="tela" title="Agrega una tela primero" detail="Las telas se registran en la página web, en Inventario." action={{ label: 'Volver', onPress: () => router.back() }} />
  return <OrderForm data={frozen.current} initial={customers.data?.find(({ id }) => id === cliente)} />
}
export default withWorkshop(NewOrderScreen, ['isMaker', 'canSell'])

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  steps: { flexDirection: 'row', paddingHorizontal: space.s, paddingBottom: space.s },
  step: { alignItems: 'center', gap: 2 },
  stepArt: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  page: { padding: space.l, gap: space.xl },
  customer: { alignItems: 'center', gap: space.s },
  group: { gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  previous: { flexGrow: 1, minWidth: 110 },
  next: { flexGrow: 2, minWidth: 170 },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l },
})
