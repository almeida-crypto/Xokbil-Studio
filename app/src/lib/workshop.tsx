import { router } from 'expo-router'
import { useMemo, type ComponentType } from 'react'
import { loadFinishedGarments } from '../../../apis/finishedGarments'
import { loadInventory } from '../../../apis/inventory'
import { loadProduction, loadSales } from '../../../apis/orders'
import { loadShopRequests } from '../../../apis/clients'
import type { Sheet } from '../../../front/src/domain/orders'
import type { RequestSnapshot, ShopRequest } from '../../../front/src/domain/clients'
import { Message, Skeleton } from '../ui/kit'
import { Page } from '../ui/form'
import { useBusiness, useWorkshop, useWorkshopRemote } from './business'
import { client } from './supabase'
import { refreshRemote } from './useRemote'

/** Vuelve a cargar todo lo que ya se abrió del negocio. */
export const refreshWorkshop = () => refreshRemote('negocio:')

export const useGarments = () => useWorkshopRemote('prendas', (workshop, signal) => loadFinishedGarments(client, workshop, signal))
export const useMaterials = () => useWorkshopRemote('materiales', (workshop, signal) => loadInventory(client, workshop, signal))
export const useShopRequests = () => useWorkshopRemote('solicitudes', (workshop, signal) => loadShopRequests(client, workshop, signal))
/** Pedidos con importes para quien vende; sin precios para producción. */
export function useOrders() {
  const { canSell } = useWorkshop()
  return useWorkshopRemote('pedidos', (workshop, signal) => (canSell ? loadSales : loadProduction)(client, workshop, signal))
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

/** Nombres guardados en la ficha, para dibujar la prenda aunque cambie el inventario. El color exacto viene del inventario. */
export function useSheetSnapshot(sheet: Sheet | undefined): RequestSnapshot {
  const { data: materials } = useMaterials()
  const fabricColorHex = materials?.fabrics.find(({ id }) => id === sheet?.draft.fabricId)?.colorHex
  return useMemo(() => ({
    fabricName: sheet?.fabric, fabricColorHex,
    embroideries: sheet?.embroideries?.map((item) => ({ zone: item.zone, designName: item.design, threadName: item.threads[0]?.name ?? '' }))
      ?? (sheet?.design ? [{ zone: 'chest-left', designName: sheet.design, threadName: sheet.thread ?? '' }] : undefined),
  }), [sheet, fabricColorHex])
}

/** Estados que dependen del cliente se nombran como espera, no como pendiente del negocio. */
export function shopRequestLabel(request: ShopRequest) {
  if (request.status === 'quoted') return 'Esperando al cliente'
  if (request.status === 'accepted') return request.depositCents ? 'Esperando anticipo' : 'Falta confirmar'
  return undefined
}
