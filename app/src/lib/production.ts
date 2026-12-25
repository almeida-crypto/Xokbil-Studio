import { moveProductionOrder } from '../../../apis/orders'
import { stages, type Order, type Stage } from '../../../front/src/domain/orders'
import { confirm, success } from './feedback'
import { client } from './supabase'
import { refreshWorkshop } from './workshop'

const labels: Partial<Record<Stage, string>> = {
  'En corte': 'Avanzar a corte', 'En bordado': 'Avanzar a bordado', 'En armado': 'Avanzar a armado',
  'Listo para entrega': 'Marcar lista para entrega', Entregado: 'Marcar como entregada',
}
export const advanceLabel = (order: Order) => labels[stages[stages.indexOf(order.stage) + 1]]
/** Un pedido con saldo no se entrega. A producción el servidor solo le dice si ya se puede. */
export const deliveryBlocked = (order: Order) => order.stage === 'Listo para entrega' && (order.balance > 0 || order.deliveryReady === false)

export async function advance(workshop: string, order: Order) {
  await moveProductionOrder(client, workshop, order)
  refreshWorkshop()
  success(`${order.id}: ${stages[stages.indexOf(order.stage) + 1]}`)
}

/** Entregar no se puede deshacer, así que se confirma; las demás etapas avanzan directo. */
export function askToAdvance(order: Order, run: () => void) {
  if (order.stage !== 'Listo para entrega') return run()
  confirm(`¿Entregar ${order.id}?`, 'El pedido se cierra y ya no cambia de etapa.', 'Entregar', run)
}
