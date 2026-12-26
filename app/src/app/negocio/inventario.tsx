import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { moveFinishedStock } from '../../../../apis/finishedGarments'
import { correctStock, type StockKind } from '../../../../apis/inventory'
import { parseFinishedMovement, type FinishedGarment, type ManualMovementKind } from '../../../../front/src/domain/finishedGarments'
import {
  adjustmentReasons, inventoryStock, parseAdjustment, parseInventoryFields, type InventoryItem, type InventoryKind,
} from '../../../../front/src/domain/inventory'
import { stockLevel } from '../../../../front/src/domain/sales'
import { matchesSearch } from '../../../../front/src/lib/format'
import { fabricTone, threadTone } from '../../../../front/src/ui/garmentShape'
import { useWorkshop } from '../../lib/business'
import { success } from '../../lib/feedback'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { Loading, refreshWorkshop, useGarments, useMaterials, useSettings, withWorkshop } from '../../lib/workshop'
import { GarmentRow, Row } from '../../ui/business'
import { Actions, Choices, Field, Notice, plain, SearchBox, Segments, Sheet } from '../../ui/form'
import { AppText, Button, Message, Tag } from '../../ui/kit'
import { Appear } from '../../ui/motion'
import { space } from '../../ui/theme'

type Tab = 'prendas' | 'telas' | 'hilos' | 'bordados'
const kinds: Record<Exclude<Tab, 'prendas'>, InventoryKind> = { telas: 'fabrics', hilos: 'threads', bordados: 'embroideries' }
const tabs = [
  { value: 'prendas', label: 'Prendas', picture: 'prenda' }, { value: 'telas', label: 'Telas', picture: 'tela' },
  { value: 'hilos', label: 'Hilos', picture: 'hilo' }, { value: 'bordados', label: 'Bordados', picture: 'bordado' },
] as const
const amount = (kind: InventoryKind, value: number) => kind === 'fabrics' ? `${value.toLocaleString('es-MX')} m` : `${value} ${value === 1 ? 'carrete' : 'carretes'}`

/** Entrada o corrección de piezas terminadas. La salida por venta se registra en Nueva venta. */
function GarmentSheet({ item, onClose }: { item: FinishedGarment; onClose: () => void }) {
  const { id: workshop, isAdmin, isMaker, canProduce, canSell } = useWorkshop()
  const options: { value: ManualMovementKind; label: string }[] = [
    ...(canProduce ? [{ value: 'Producción terminada' as const, label: 'Entraron piezas' }] : []),
    ...(canSell ? [{ value: 'Devolución' as const, label: 'Devolución' }] : []),
    ...(isAdmin ? [{ value: 'Ajuste' as const, label: 'Ajuste de conteo' }] : []),
  ]
  const [kind, setKind] = useState<ManualMovementKind | ''>(options[0]?.value ?? '')
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')
  const { pending, error, setError, run } = useAction()

  function save() {
    if (!kind) return
    const parsed = parseFinishedMovement(kind, { quantity, note }, item.stock)
    if ('field' in parsed) return setError(parsed.message)
    void run('mover', async () => {
      const stock = await moveFinishedStock(client, workshop, item.id, item.stock, parsed)
      refreshWorkshop()
      success(`${item.code}: ${stock} en existencia.`)
      onClose()
    }, 'No pudimos guardar el movimiento. Actualiza e intenta de nuevo.')
  }

  return <Sheet open title={item.title ?? item.garment} onClose={onClose}>
    <AppText>{item.code} · Talla {item.size} · {item.stock} en existencia</AppText>
    <Button kind="secondary" icon="barcode" label="Imprimir etiqueta" onPress={() => { onClose(); router.push({ pathname: '/negocio/etiquetas', params: { prenda: item.id } }) }} />
    {isAdmin && <Button kind="secondary" icon="tag" label="Editar prenda, precio o foto" onPress={() => { onClose(); router.push({ pathname: '/negocio/prenda', params: { id: item.id } }) }} />}
    {options.length > 0 && <>
      <Choices label="Movimiento" options={options} value={kind} onChange={(value) => { setKind(value); setError('') }} />
      <Field label={kind === 'Ajuste' ? 'Diferencia de piezas' : 'Piezas'} value={quantity} onChangeText={setQuantity}
        keyboardType={kind === 'Ajuste' ? 'numbers-and-punctuation' : 'number-pad'} hint={kind === 'Ajuste' ? 'Usa menos para quitar, por ejemplo -1.' : undefined} />
      <Field label={kind === 'Ajuste' ? 'Motivo' : 'Nota (opcional)'} value={note} onChangeText={setNote} maxLength={200} />
      <Notice text={error} />
      <Button label={pending ? 'Guardando…' : 'Guardar movimiento'} busy={pending !== ''} onPress={save} />
    </>}
    {!isMaker && !canSell && <AppText muted>Tu cuenta solo consulta el inventario.</AppText>}
  </Sheet>
}

function MaterialSheet({ kind, item, onClose }: { kind: StockKind; item: InventoryItem; onClose: () => void }) {
  const { id: workshop } = useWorkshop()
  const current = inventoryStock(kind, item) ?? 0
  const [stock, setStock] = useState('')
  const [reason, setReason] = useState<string>('')
  const [note, setNote] = useState('')
  const { pending, error, setError, run } = useAction()

  function save() {
    const fields = parseInventoryFields(kind, { name: item.name, stock })
    if ('field' in fields) return setError(fields.message)
    const next = fields.stock ?? 0
    if (next === current) return setError('Escribe una existencia distinta de la actual.')
    const why = parseAdjustment({ reason, note }, true)
    if ('field' in why) return setError(why.message)
    void run('corregir', async () => {
      await correctStock(client, workshop, kind, item, { name: item.name, stock: next, ...why })
      refreshWorkshop()
      success(`${item.name}: ${amount(kind, next)}.`)
      onClose()
    }, 'No pudimos corregir la existencia. Actualiza e intenta de nuevo.')
  }

  return <Sheet open title={item.name} onClose={onClose}>
    <AppText>{item.code} · {amount(kind, current)} en existencia</AppText>
    <Field label={kind === 'fabrics' ? 'Metros contados' : 'Carretes contados'} value={stock} onChangeText={setStock} keyboardType={kind === 'fabrics' ? 'decimal-pad' : 'number-pad'} placeholder={String(current)} />
    <Choices label="Motivo" options={plain(adjustmentReasons)} value={reason as (typeof adjustmentReasons)[number] | ''} onChange={setReason} />
    <Field label={reason === 'Otro' ? 'Detalle' : 'Detalle (opcional)'} value={note} onChangeText={setNote} maxLength={200} />
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : 'Corregir existencia'} busy={pending !== ''} onPress={save} />
  </Sheet>
}

function InventoryScreen() {
  const params = useLocalSearchParams<{ tab?: string }>()
  const { isAdmin, isMaker } = useWorkshop()
  const [tab, setTab] = useState<Tab>(isMaker ? tabs.find(({ value }) => value === params.tab)?.value ?? 'prendas' : 'prendas')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState('')
  const garments = useGarments()
  const materials = useMaterials()
  const { data: settings } = useSettings()
  const source = tab === 'prendas' ? garments : materials

  const header = <View style={styles.header}>
    <SearchBox label={tab === 'prendas' ? 'Buscar prenda, código o talla' : 'Buscar nombre o clave'} value={query} onChange={setQuery} />
    {isMaker && <View style={styles.bleed}><Segments options={tabs} value={tab} onChange={(value) => { setTab(value); setOpen(''); setQuery('') }} /></View>}
    {tab === 'prendas' && <Actions>
      {isAdmin && <View style={styles.half}><Button icon="plus" label="Agregar prenda" onPress={() => router.push('/negocio/prenda')} /></View>}
      <View style={styles.half}><Button kind="secondary" icon="barcode" label="Etiquetas" onPress={() => router.push('/negocio/etiquetas')} /></View>
    </Actions>}
    {tab !== 'prendas' && <AppText variant="small" muted>{isAdmin && tab !== 'bordados' ? 'Toca un material para corregir su existencia. ' : ''}Las altas se hacen en la página web.</AppText>}
  </View>
  if (!source.data) return <Loading failed={source.failed} retry={source.retry} />
  const refresh = <RefreshControl refreshing={source.refreshing} onRefresh={() => void source.refresh()} />
  const empty = <Message title="Nada por aquí" detail={query ? 'Prueba con otra búsqueda.' : 'Todavía no hay registros.'} />

  if (tab === 'prendas') {
    const selected = garments.data?.find(({ id }) => id === open)
    return <>
      <FlatList data={garments.data?.filter((item) => matchesSearch(`${item.code} ${item.title ?? ''} ${item.garment} ${item.size} ${item.fabricName}`, query))}
        keyExtractor={(item) => item.id} renderItem={({ item, index }) => <Appear index={index}><GarmentRow item={item} onPress={() => setOpen(item.id)} /></Appear>}
        contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" ListHeaderComponent={header} ListEmptyComponent={empty} refreshControl={refresh} />
      {selected && <GarmentSheet key={selected.id} item={selected} onClose={() => setOpen('')} />}
    </>
  }
  const kind = kinds[tab]
  const items = materials.data?.[kind] ?? []
  const selected = items.find(({ id }) => id === open)
  const low = settings && (kind === 'fabrics' ? settings.lowStockFabricM : settings.lowStockThreadSpools)
  return <>
    <FlatList data={items.filter((item) => matchesSearch(`${item.code} ${item.name}`, query))} keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" ListHeaderComponent={header} ListEmptyComponent={empty} refreshControl={refresh}
      renderItem={({ item, index }) => {
        const stock = inventoryStock(kind, item)
        const level = stock !== undefined && low !== undefined ? stockLevel(stock, low) : 'ok'
        const detail = stock !== undefined ? amount(kind, stock) : item.dstInfo ? `${item.dstInfo.stitches.toLocaleString('es-MX')} puntadas · ${item.dstInfo.blocks} ${item.dstInfo.blocks === 1 ? 'color' : 'colores'}` : 'Sin archivo DST'
        return <Appear index={index}><Row label={`${item.name}, ${item.code}, ${detail}${level === 'low' ? ', existencia baja' : ''}`} onPress={isAdmin && kind !== 'embroideries' ? () => setOpen(item.id) : undefined}>
          <View style={styles.material}>
            {kind !== 'embroideries' && <View style={[styles.swatch, { backgroundColor: (kind === 'fabrics' ? fabricTone : threadTone)(item.name, item.colorHex).fill }]} />}
            <View style={styles.fill}><AppText variant="strong">{item.name}</AppText><AppText variant="small" muted>{item.code}</AppText></View>
            <Tag label={detail} tone={level === 'out' ? 'out' : level === 'low' ? 'wait' : 'plain'} />
          </View>
        </Row></Appear>
      }} />
    {selected && kind !== 'embroideries' && <MaterialSheet key={selected.id} kind={kind} item={selected} onClose={() => setOpen('')} />}
  </>
}
export default withWorkshop(InventoryScreen)

const styles = StyleSheet.create({
  fill: { flex: 1 },
  half: { flexGrow: 1, minWidth: 140 },
  header: { gap: space.m },
  bleed: { marginHorizontal: -space.l },
  list: { gap: space.m, padding: space.l, paddingBottom: space.xxl },
  material: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#728379' },
})
