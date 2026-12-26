// src/domain/sales.ts
import type { PaymentMethod, SalePaymentInput } from '../../../apis/sales'
import { parseCents } from './orders.ts'

export type CartLine = { itemId: string; quantity: number; unitCents: number; expectedStock: number }
export type CartTotals = { subtotal: number; discount: number; total: number }

const intMax = 2_147_483_647
const safe = (value: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max

function lineIsValid(line: CartLine) {
  return Boolean(line.itemId.trim()) && safe(line.quantity, intMax) && line.quantity > 0
    && safe(line.unitCents, intMax) && safe(line.expectedStock, intMax)
}

export function cartTotals(lines: readonly CartLine[], discount: number): CartTotals {
  if (lines.length > 50 || lines.some(line => !lineIsValid(line))) {
    throw new RangeError('Revisa las cantidades y los precios.')
  }
  if (new Set(lines.map(line => line.itemId)).size !== lines.length) {
    throw new RangeError('Agrupa cada prenda en una única línea.')
  }
  const subtotal = lines.reduce((sum, line) => sum + BigInt(line.quantity) * BigInt(line.unitCents), 0n)
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER) || !safe(discount) || BigInt(discount) > subtotal) {
    throw new RangeError('Revisa el subtotal y el descuento.')
  }
  return { subtotal: Number(subtotal), discount, total: Number(subtotal) - discount }
}

export function changeDue(total: number, cashReceived: number) {
  if (!safe(total) || !safe(cashReceived) || cashReceived < total) {
    throw new RangeError('El efectivo recibido debe cubrir el importe.')
  }
  return cashReceived - total
}

// Stock es el mapa de existencias vigentes del catálogo, por id de prenda.
export function validateCart(lines: readonly CartLine[], stock: ReadonlyMap<string, number>): string | undefined {
  if (!lines.length || lines.length > 50) return 'Agrega entre 1 y 50 prendas distintas.'
  const items = new Set<string>()
  for (const line of lines) {
    if (!lineIsValid(line) || items.has(line.itemId)) return 'Revisa las cantidades, precios y prendas repetidas.'
    items.add(line.itemId)
    const quantity = stock.get(line.itemId)
    if (quantity === undefined || !safe(quantity, intMax)) return 'Actualiza las prendas del catálogo.'
    if (quantity !== line.expectedStock) return 'La existencia cambió. Actualiza el carrito.'
    if (line.quantity > quantity) return 'La venta supera la existencia disponible.'
  }
  return undefined
}

export function stockLevel(quantity: number, threshold: number): 'ok' | 'low' | 'out' {
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(threshold) || threshold < 0) {
    throw new RangeError('Revisa los valores de existencia.')
  }
  return quantity === 0 ? 'out' : quantity <= threshold ? 'low' : 'ok'
}

/** Descuento en centavos, escrito en pesos o en porcentaje. Vacío es cero; `undefined` si no es válido. */
export function discountFrom(input: string, mode: 'mxn' | 'pct', subtotal: number): number | undefined {
  const text = input.trim()
  if (!text) return 0
  if (mode === 'mxn') return parseCents(text)
  const percent = Number(text)
  return Number.isFinite(percent) && percent >= 0 && percent <= 100 ? Math.round(subtotal * percent / 100) : undefined
}

/** Lo que se captura al cobrar. Los importes son texto, como los escribe la persona. */
export type SalePaymentForm = {
  split: boolean; method1: PaymentMethod; amount1: string; cash1: string; method2: PaymentMethod; cash2: string
}

/** Pagos de la venta o el mensaje de lo que falta corregir. */
export function buildSalePayments(total: number, form: SalePaymentForm): SalePaymentInput[] | string {
  if (total === 0) return []
  if (!form.split) {
    if (form.method1 === 'Efectivo') {
      const received = form.cash1.trim() ? parseCents(form.cash1) : total
      if (received === undefined || received < total) {
        return 'El efectivo recibido debe cubrir el total de la venta.'
      }
      return [{ method: 'Efectivo', amountCents: total, cashReceivedCents: received }]
    }
    return [{ method: form.method1, amountCents: total }]
  }
  const part1 = parseCents(form.amount1)
  if (!part1 || part1 <= 0 || part1 >= total) {
    return 'En pago dividido, captura un primer importe mayor que $0 y menor que el total.'
  }
  const part2 = total - part1
  const list: SalePaymentInput[] = []
  if (form.method1 === 'Efectivo') {
    const rec1 = form.cash1.trim() ? parseCents(form.cash1) : part1
    if (rec1 === undefined || rec1 < part1) return 'El efectivo recibido del pago 1 debe cubrir su importe.'
    list.push({ method: 'Efectivo', amountCents: part1, cashReceivedCents: rec1 })
  } else {
    list.push({ method: form.method1, amountCents: part1 })
  }
  if (form.method2 === 'Efectivo') {
    const rec2 = form.cash2.trim() ? parseCents(form.cash2) : part2
    if (rec2 === undefined || rec2 < part2) return 'El efectivo recibido del pago 2 debe cubrir su importe.'
    list.push({ method: 'Efectivo', amountCents: part2, cashReceivedCents: rec2 })
  } else {
    list.push({ method: form.method2, amountCents: part2 })
  }
  return list
}
