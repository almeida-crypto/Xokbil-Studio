// Reglas puras del inventario de prendas terminadas y sus movimientos de existencia.
import { parseCents } from './orders.ts'

/** Movimientos que registra una persona. Los demás los generan las compras y los apartados de clientes. */
export type ManualMovementKind = 'Producción terminada' | 'Venta' | 'Ajuste' | 'Devolución'
export type FinishedMovementKind = ManualMovementKind | 'Compra' | 'Apartado' | 'Fin de apartado'

export type FinishedGarment = {
  id: string
  code: string
  garment: string
  size: string
  /** Nombre comercial del modelo en el catálogo. */
  title?: string
  description: string
  published: boolean
  /** Falta cuando la tela se escribió a mano. */
  fabricId?: string
  fabricName: string
  /** Color propio de la prenda o, si no tiene, el de su tela. */
  fabricColorHex?: string
  collar: string
  sleeve: string
  designId?: string
  designName?: string
  embroideryNote: string
  unitPriceCents: number
  stock: number
  photoUrl?: string
  createdAt: string
}

export type FinishedMovement = {
  id: string
  itemId: string
  kind: FinishedMovementKind
  quantityDelta: number
  stockBefore: number
  stockAfter: number
  unitPriceCents?: number
  customerId?: string
  customerName?: string
  note?: string
  createdAt: string
}

export type FinishedStockBadge = 'Agotada' | 'Pocas' | undefined

/** Devuelve la etiqueta de alerta cuando quedan 2 piezas o menos. */
export function finishedStockBadge(stock: number): FinishedStockBadge {
  if (stock <= 0) return 'Agotada'
  if (stock <= 2) return 'Pocas'
  return undefined
}

export type FinishedMovementInput = {
  quantity: string
  unitPrice?: string
  customerId?: string
  note?: string
}

export type ParsedFinishedMovement = {
  kind: ManualMovementKind
  quantity: number
  unitPriceCents: number | null
  customerId: string | null
  note: string | null
}

/** Valida un movimiento de existencia de prenda terminada antes de enviarlo a Supabase. */
export function parseFinishedMovement(
  kind: ManualMovementKind,
  input: FinishedMovementInput,
  currentStock: number,
): ParsedFinishedMovement | { field: 'quantity' | 'unitPrice' | 'note'; message: string } {
  const qtyText = input.quantity.trim()
  const note = input.note?.trim() || null
  if (kind === 'Ajuste') {
    if (!/^-?\d+$/.test(qtyText) || Number(qtyText) === 0 || !Number.isSafeInteger(Number(qtyText))) {
      return { field: 'quantity', message: 'Ingresa un ajuste entero distinto de cero (por ejemplo +2 o -1).' }
    }
    const delta = Number(qtyText)
    if (currentStock + delta < 0) {
      return { field: 'quantity', message: `El ajuste no puede dejar existencia negativa (actual: ${currentStock}).` }
    }
    if (!note) {
      return { field: 'note', message: 'Escribe el motivo del ajuste.' }
    }
    return { kind, quantity: delta, unitPriceCents: null, customerId: null, note }
  }

  if (!/^\d+$/.test(qtyText) || Number(qtyText) <= 0 || !Number.isSafeInteger(Number(qtyText))) {
    return { field: 'quantity', message: 'Ingresa una cantidad entera mayor que cero.' }
  }
  const quantity = Number(qtyText)
  if (kind === 'Venta') {
    if (quantity > currentStock) {
      return { field: 'quantity', message: currentStock === 0 ? 'Esta prenda está agotada.' : `Solo hay ${currentStock} en existencia.` }
    }
    const unitPriceCents = parseCents(input.unitPrice ?? '')
    if (unitPriceCents === undefined || unitPriceCents > 2_147_483_647) {
      return { field: 'unitPrice', message: 'Ingresa el precio unitario de la venta en MXN.' }
    }
    return { kind, quantity, unitPriceCents, customerId: input.customerId?.trim() || null, note }
  }

  return { kind, quantity, unitPriceCents: null, customerId: input.customerId?.trim() || null, note }
}
