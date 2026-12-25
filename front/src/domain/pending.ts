// Resumen de Inicio y sus pendientes. Lo usan la web y la app nativa.
import type { DashboardSnapshot } from '../../../apis/reports'
import { money, todayMerida } from '../lib/format.ts'
import type { Order } from './orders.ts'
import { quoteStatus } from './quotes.ts'
import { fitsBusiness, type BusinessKind } from './shops.ts'

export type PendingTask = {
  id: string
  label: string
  count: number
  countText?: string
  /** Ruta de la web donde se resuelve; la app la traduce a su pantalla. */
  to: string
  tone?: 'warning' | 'error' | 'info'
}

export type TodaySale = { folio: string; createdAt: string; totalCents: number }

export type PendingSummary = {
  orders: Order[]
  openQuotes: number
  finishedStock: number
  soldOut: number
  published: number
  todaySales: TodaySale[]
  tasks: PendingTask[]
  totalPending: number
}

function daysUntil(today: string, isoDate: string): number {
  const days = (Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000
  return Number.isFinite(days) ? Math.round(days) : 999
}

/** Cuenta lo que hay por atender según el rol y el tipo de negocio. */
export function pendingSummary(
  snapshot: DashboardSnapshot, role: 'admin' | 'counter' | 'production', kind: BusinessKind, today: string,
): PendingSummary {
  const canSell = role === 'admin' || role === 'counter'
  const canProduce = role === 'admin' || role === 'production'
  const isAdmin = role === 'admin'
  const { orders, settings, openQuoteRows, finishedRows, fabricsRows, threadsRows, hasPriceList, completedSalesTodayRows, monthExpensesCount, catalogPublished, openRequests } = snapshot

  const openQuoteList = openQuoteRows.filter((row) => quoteStatus('open', String(row.valid_until)) === 'open')
  const expiringQuotes = openQuoteList.filter((row) => {
    const days = daysUntil(today, String(row.valid_until))
    return days >= 0 && days <= 3
  }).length

  const todaySalesFiltered = completedSalesTodayRows.filter((row) => todayMerida(new Date(String(row.created_at))) === today)
  const todaySales = {
    count: todaySalesFiltered.length,
    totalCents: todaySalesFiltered.reduce((sum, row) => sum + Number(row.total_cents ?? 0), 0),
  }

  const finishedStock = finishedRows.reduce((sum, row) => sum + Number(row.stock ?? 0), 0)
  const lowGarments = finishedRows.filter((row) => Number(row.stock ?? 0) <= settings.lowStockGarments).length
  const lowFabrics = fabricsRows.filter((row) => Number(row.stock_meters ?? 0) <= settings.lowStockFabricM).length
  const lowThreads = threadsRows.filter((row) => Number(row.stock_spools ?? 0) <= settings.lowStockThreadSpools).length
  const lowMaterials = lowFabrics + lowThreads
  const missingColors = isAdmin
    ? fabricsRows.filter((row) => !row.color_hex).length + threadsRows.filter((row) => !row.color_hex).length
    : 0

  const readyUndelivered = orders.filter((order) => order.stage === 'Listo para entrega').length
  const withBalance = canSell ? orders.filter((order) => order.balance > 0).length : 0

  const allTasks: PendingTask[] = []

  if (canSell && todaySales.count > 0) {
    allTasks.push({
      id: 'today-sales',
      label: 'Ventas de mostrador hoy',
      count: todaySales.count,
      countText: `${todaySales.count} · ${money.format(todaySales.totalCents / 100)}`,
      to: '/ventas',
      tone: 'info',
    })
  }
  if (openRequests > 0) {
    allTasks.push({ id: 'client-requests', label: 'Solicitudes de clientes por atender', count: openRequests, to: '/solicitudes', tone: 'warning' })
  }
  if (readyUndelivered > 0) {
    allTasks.push({
      id: 'ready',
      label: 'Pedidos listos sin entregar',
      count: readyUndelivered,
      to: canProduce ? '/produccion?etapa=Listo+para+entrega' : '/pedidos',
      tone: 'info',
    })
  }
  if (canSell && withBalance > 0) {
    allTasks.push({
      id: 'balance',
      label: 'Pedidos con saldo pendiente',
      count: withBalance,
      to: '/clientes?vista=por-cobrar',
      tone: 'warning',
    })
  }
  if (canSell && expiringQuotes > 0) {
    allTasks.push({
      id: 'expiring-quotes',
      label: 'Cotizaciones que vencen en 3 días o menos',
      count: expiringQuotes,
      to: '/pedidos?vista=cotizaciones',
      tone: 'warning',
    })
  }
  if (lowGarments > 0) {
    allTasks.push({
      id: 'low-garments',
      label: 'Prendas terminadas con existencia baja o agotada',
      count: lowGarments,
      to: '/inventario?tab=prendas',
      tone: 'error',
    })
  }
  if (lowMaterials > 0) {
    allTasks.push({
      id: 'low-materials',
      label: 'Materiales con existencia baja o agotada',
      count: lowMaterials,
      to: lowFabrics > 0 ? '/inventario?tab=telas' : '/inventario?tab=hilos',
      tone: 'warning',
    })
  }
  if (isAdmin && monthExpensesCount === 0) {
    allTasks.push({
      id: 'month-expenses',
      label: 'Gastos sin registrar este mes',
      count: 1,
      countText: 'Sin registros',
      to: '/gastos',
      tone: 'warning',
    })
  }
  if (isAdmin && !hasPriceList) {
    allTasks.push({
      id: 'price-list',
      label: 'Configurar lista de precios para cotizaciones',
      count: 1,
      countText: 'Pendiente',
      to: '/preferencias?tab=precios',
      tone: 'info',
    })
  }
  if (isAdmin && missingColors > 0) {
    allTasks.push({
      id: 'missing-colors',
      label: 'Materiales sin color real asignado',
      count: missingColors,
      to: '/inventario?tab=telas',
      tone: 'info',
    })
  }

  if (isAdmin && !catalogPublished && finishedRows.length > 0) {
    allTasks.push({
      id: 'publish-catalog',
      label: 'Publicar tu catálogo para que te encuentren',
      count: 1,
      countText: 'Pendiente',
      to: '/catalogo',
      tone: 'info',
    })
  }
  const tasks = allTasks.filter((task) => fitsBusiness(kind, task.to))

  return {
    orders,
    openQuotes: openQuoteList.length,
    finishedStock,
    soldOut: finishedRows.filter((row) => row.stock <= 0).length,
    published: finishedRows.filter((row) => row.published).length,
    todaySales: todaySalesFiltered.map((row) => ({ folio: row.folio, createdAt: row.created_at, totalCents: row.total_cents })),
    tasks,
    totalPending: tasks.filter((t) => t.id !== 'today-sales').length,
  }
}
