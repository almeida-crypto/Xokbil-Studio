import { useCallback, useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useWorkshopData, type DataProps } from '../../../../apis/errors'
import { loadDashboardSnapshot } from '../../../../apis/reports'
import type { WorkshopRole } from '../../auth/WorkshopAccess'
import { pendingSummary, type PendingSummary } from '../../domain/pending'
import type { BusinessKind } from '../../domain/shops'
import { todayMerida } from '../../lib/format'
import { LoadingData } from '../../ui/LoadingData'
import { Dashboard } from './Dashboard'
import { ShopDashboard } from './ShopDashboard'

export async function loadPendingSummary(
  api: SupabaseClient,
  workshopId: string,
  role: WorkshopRole,
  kind: BusinessKind,
  signal: AbortSignal,
): Promise<PendingSummary> {
  const today = todayMerida()
  const snapshot = await loadDashboardSnapshot(api, workshopId, role, today, `${today.slice(0, 7)}-01`, signal)
  return pendingSummary(snapshot, role, kind, today)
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
