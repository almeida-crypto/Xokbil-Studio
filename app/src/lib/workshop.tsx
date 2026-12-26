import { router } from 'expo-router'
import { type ComponentType } from 'react'
import { loadCustomers } from '../../../apis/customers'
import { loadFinishedGarments } from '../../../apis/finishedGarments'
import { loadInventory } from '../../../apis/inventory'
import { loadProduction, loadSales } from '../../../apis/orders'
import { loadShopRequests } from '../../../apis/clients'
import { loadCounterSales } from '../../../apis/sales'
import type { Draft, Order, Sheet } from '../../../front/src/domain/orders'
import type { RequestSnapshot, ShopRequest } from '../../../front/src/domain/clients'
import { Message, Skeleton } from '../ui/kit'
import { Page } from '../ui/form'
import { useBusiness, useWorkshop, useWorkshopRemote } from './business'
import { loadWorkshopSettings } from '../../../apis/settings'
import { client } from './supabase'
import { refreshRemote } from './useRemote'

/** Vuelve a cargar todo lo que ya se abrió del negocio. */
export const refreshWorkshop = () => refreshRemote('negocio:')

export const useGarments = () => useWorkshopRemote('prendas', (workshop, signal) => loadFinishedGarments(client, workshop, signal))
export const useMaterials = () => useWorkshopRemote('materiales', (workshop, signal) => loadInventory(client, workshop, signal))
export const useCustomers = () => useWorkshopRemote('clientes', (workshop, signal) => loadCustomers(client, workshop, signal))
export const useSales = () => useWorkshopRemote('ventas', (workshop, signal) => loadCounterSales(client, workshop, signal))
export const useShopRequests = () => useWorkshopRemote('solicitudes', (workshop, signal) => loadShopRequests(client, workshop, signal))
/** Pedidos con importes para quien vende; sin precios para producción. */
export function useOrders() {
  const { canSell } = useWorkshop()
  return useWorkshopRemote('pedidos', (workshop, signal) => (canSell ? loadSales : loadProduction)(client, workshop, signal))
}

/** Saldo en centavos de cada cliente que debe. */
export function owedByCustomer(orders: readonly Order[] | undefined) {
  const owed = new Map<string, number>()
  for (const { customerId, balance } of orders ?? []) {
    if (customerId && balance > 0) owed.set(customerId, (owed.get(customerId) ?? 0) + Math.round(balance * 100))
  }
  return owed
}

type Permission = 'isAdmin' | 'canSell' | 'canProduce' | 'isMaker'

/** Solo muestra la pantalla si hay un negocio abierto y el rol la permite. Supabase vuelve a revisar cada acción. */
export function withWorkshop<Props extends object>(Screen: ComponentType<Props>, needs: readonly Permission[] = []) {
  function Allowed(props: Props) {
    const workshop = useWorkshop()
    if (needs.every((permission) => workshop[permission])) return <Screen {...props} />
    return <Message title="Tu cuenta no abre esta sección" detail="Pide a Administración que revise tu permiso."
      action={{ label: 'Volver', onPress: () => router.back() }} />
  }
  return function WorkshopScreen(props: Props) {
    const { current, status } = useBusiness()
    if (current) return <Allowed key={current.id} {...props} />
    if (status === 'loading') return <Loading />
    return <Message title="No hay un negocio abierto" detail="Entra con la cuenta de tu negocio." action={{ label: 'Ir a Mi cuenta', onPress: () => router.dismissTo('/cuenta') }} />
  }
}

/** Carga o falla de conexión mientras no hay datos. */
export function Loading({ failed, retry }: { failed?: boolean; retry?: () => unknown }) {
  return failed
    ? <Message title="Sin conexión" detail="No pudimos cargar los datos. Revisa tu internet." action={retry && { label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 52 }} /><Skeleton style={{ height: 120 }} /><Skeleton style={{ height: 120 }} /></Page>
}

/** Datos del negocio para tickets y avisos de existencia. */
export const useSettings = () => useWorkshopRemote('ajustes', (workshop, signal) => loadWorkshopSettings(client, workshop, signal))

type Tone = { name: string; colorHex?: string }
export type Tones = { fabrics: readonly Tone[]; threads: readonly Tone[] }
/** Prenda de un pedido lista para dibujar. La ficha guarda nombres, no identificadores; el color exacto viene del inventario. */
export function sheetDrawing(sheet: Sheet, tones?: Tones): { draft: Draft; snapshot: RequestSnapshot } {
  const hex = (items: readonly Tone[] | undefined, name?: string) => items?.find((item) => item.name === name)?.colorHex
  const embroideries = sheet.embroideries ?? (sheet.design
    ? [{ zone: 'chest-left' as const, design: sheet.design, repeat: 1, mirror: false, threads: [{ name: sheet.thread ?? '' }] }] : [])
  return {
    draft: { ...sheet.draft, embroideries: embroideries.map((item) => ({ zone: item.zone, designId: item.design, threadIds: [], repeat: String(item.repeat), mirror: item.mirror })) },
    snapshot: {
      fabricName: sheet.fabric, fabricColorHex: hex(tones?.fabrics, sheet.fabric),
      embroideries: embroideries.map(({ zone, design, threads }) => ({ zone, designName: design, threadName: threads[0]?.name ?? '', threadColorHex: hex(tones?.threads, threads[0]?.name) })),
    },
  }
}

/** Estados que dependen del cliente se nombran como espera, no como pendiente del negocio. */
export function shopRequestLabel(request: ShopRequest) {
  if (request.status === 'quoted') return 'Esperando al cliente'
  if (request.status === 'accepted') return request.depositCents ? 'Esperando anticipo' : 'Falta confirmar'
  return undefined
}
