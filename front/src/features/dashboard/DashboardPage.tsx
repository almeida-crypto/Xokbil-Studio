import { useCallback, useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useWorkshopData, type DataProps } from '../../../../apis/errors'
import { loadDashboardSnapshot } from '../../../../apis/reports'
import type { WorkshopRole } from '../../auth/WorkshopAccess'
import type { Order } from '../../domain/orders'
import { quoteStatus } from '../../domain/quotes'
import { fitsBusiness, type BusinessKind } from '../../domain/shops'
import { todayMerida } from '../../lib/csvDownload'
import { money } from '../../lib/format'
import { LoadingData } from '../../ui/LoadingData'
import { Dashboard, type PendingTask } from './Dashboard'
import { ShopDashboard, type TodaySale } from './ShopDashboard'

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

function daysUntilIsoDate(isoDate: string): number {
  const today = todayMerida()
  const todayUtc = Date.parse(`${today}T00:00:00Z`)
  const targetUtc = Date.parse(`${isoDate}T00:00:00Z`)
  if (!Number.isFinite(todayUtc) || !Number.isFinite(targetUtc)) return 999
  return Math.round((targetUtc - todayUtc) / 86_400_000)
}

export async function loadPendingSummary(
  api: SupabaseClient,
  workshopId: string,
  role: WorkshopRole,
  kind: BusinessKind,
  signal: AbortSignal,
): Promise<PendingSummary> {
  const canSell = role === 'admin' || role === 'counter'
  const canProduce = role === 'admin' || role === 'production'
  const isAdmin = role === 'admin'
  const today = todayMerida()
  const monthStart = `${today.slice(0, 7)}-01`

  const snapshot = await loadDashboardSnapshot(api, workshopId, role, today, monthStart, signal)
  const { orders, settings, openQuoteRows, finishedRows, fabricsRows, threadsRows, hasPriceList, completedSalesTodayRows, monthExpensesCount, catalogPublished, openRequests } = snapshot

  const openQuoteList = openQuoteRows.filter((row) => quoteStatus('open', String(row.valid_until)) === 'open')
  const expiringQuotes = openQuoteList.filter((row) => {
    const days = daysUntilIsoDate(String(row.valid_until))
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

export function DashboardPage({
  client, workshop, role, kind, canSell, canProduce, onPendingCount,
}: DataProps & {
  role: WorkshopRole
  kind: BusinessKind
  canSell: boolean
  canProduce: boolean
  onPendingCount?: (count: number) => void
}) {
  const load = useCallback(
    (api: SupabaseClient, workshopId: string, signal: AbortSignal) =>
      loadPendingSummary(api, workshopId, role, kind, signal),
    [role, kind],
  )
  const { data, failed, retry } = useWorkshopData(client, workshop, load)

  useEffect(() => {
    if (data && onPendingCount) onPendingCount(data.totalPending)
  }, [data, onPendingCount])

  if (data && kind === 'reseller') {
    return <ShopDashboard sales={data.todaySales} stock={data.finishedStock} soldOut={data.soldOut} published={data.published}
      tasks={data.tasks} isAdmin={role === 'admin'} />
  }
  return data
    ? <Dashboard
      orders={data.orders}
      canSell={canSell}
      canProduce={canProduce}
      finishedStock={data.finishedStock}
      tasks={data.tasks}
    />
    : <LoadingData title="Inicio" failed={failed} retry={retry} />
}
