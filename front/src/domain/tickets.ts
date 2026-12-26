// Texto del ticket que se envía al WhatsApp del cliente. Lo usan la web y la app nativa.
import { money } from '../lib/format.ts'
import type { Order } from './orders.ts'

export type SaleTicket = {
  folio: string
  createdAt: string
  customerName?: string
  lines: readonly { garment: string; size: string; quantity: number; lineTotalCents: number }[]
  discountCents: number
  totalCents: number
  payments: readonly { method: string; amountCents: number }[]
}

const day = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Merida' })
const pesos = (cents: number) => money.format(cents / 100)
const joinTicket = (blocks: readonly (readonly (string | false | undefined)[])[]) =>
  blocks.map((lines) => lines.filter(Boolean).join('\n')).filter(Boolean).join('\n\n')

/** Ticket de una venta de mostrador. Los asteriscos son las negritas de WhatsApp. */
export function saleTicketText(shop: string, sale: SaleTicket, footer = '') {
  return joinTicket([
    [`*${shop}*`, `Ticket de venta ${sale.folio}`, day.format(new Date(sale.createdAt)), sale.customerName && `Cliente: ${sale.customerName}`],
    sale.lines.map((line) => `${line.quantity} × ${line.garment}, talla ${line.size}: ${pesos(line.lineTotalCents)}`),
    [sale.discountCents > 0 && `Descuento: -${pesos(sale.discountCents)}`, `*Total: ${pesos(sale.totalCents)}*`,
      ...sale.payments.map((payment) => `${payment.method}: ${pesos(payment.amountCents)}`)],
    [footer.trim()],
  ])
}

/** Comprobante de un pedido con su último pago, lo pagado y lo que falta. */
export function orderTicketText(shop: string, order: Order, footer = '') {
  const payments = order.sale?.payments ?? []
  const last = payments.at(-1)
  const totalCents = order.sale?.totalCents ?? 0
  const balanceCents = Math.round(order.balance * 100)
  return joinTicket([
    [`*${shop}*`, `Pedido ${order.id}`, `Cliente: ${order.customer}`],
    [order.garment, order.specs],
    [last && `${last.kind} recibido el ${day.format(new Date(last.at))}: ${pesos(last.cents)}`,
      `Total del pedido: ${pesos(totalCents)}`, `Pagado: ${pesos(totalCents - balanceCents)}`,
      balanceCents > 0 ? `*Saldo pendiente: ${pesos(balanceCents)}*` : '*Pedido liquidado*'],
    [footer.trim()],
  ])
}

/** Diez dígitos del teléfono, sin espacios ni la clave de México. `undefined` si no está completo. */
export function ticketPhone(value: string | undefined) {
  const digits = (value ?? '').replace(/\D/g, '').replace(/^(?:521?)(?=\d{10}$)/, '')
  return digits.length === 10 ? digits : undefined
}
