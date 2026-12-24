import { Link } from 'react-router-dom'
import { greetingFor } from '../../domain/greeting'
import { money } from '../../lib/format'
import { DataTable, type DataTableColumn } from '../../ui/DataTable'
import { EmptyState } from '../../ui/EmptyState'
import { KpiCard } from '../../ui/KpiCard'
import { PageHeader } from '../../ui/PageHeader'
import { Icon } from '../../ui/visuals'
import { StitchedEmblem } from '../../ui/XokbilEmblem'
import { TasksCard, type PendingTask } from './Dashboard'

export type TodaySale = { folio: string; createdAt: string; totalCents: number }

const dateFmt = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' })
const timeFmt = new Intl.DateTimeFormat('es-MX', { timeStyle: 'short', timeZone: 'America/Merida' })
const formatMoney = (value: number) => money.format(value)

const columns: DataTableColumn<TodaySale>[] = [
  { key: 'folio', header: 'Folio', mobileRole: 'primary', render: (sale) => <strong>{sale.folio}</strong> },
  { key: 'time', header: 'Hora', mobileRole: 'meta', render: (sale) => timeFmt.format(new Date(sale.createdAt)) },
  { key: 'total', header: 'Total', align: 'end', width: '140px', mobileRole: 'value', render: (sale) => money.format(sale.totalCents / 100) },
]

/** Inicio de una tienda que revende: ventas, existencias y catálogo en lugar de producción. */
export function ShopDashboard({ sales, stock, soldOut, published, tasks, isAdmin }: {
  sales: TodaySale[]
  stock: number
  soldOut: number
  published: number
  tasks: PendingTask[]
  isAdmin: boolean
}) {
  const now = new Date()
  const totalCents = sales.reduce((sum, sale) => sum + sale.totalCents, 0)
  return <>
    <PageHeader
      variant="hero"
      kicker={greetingFor(now.getHours())}
      title="Inicio"
      subtitle={dateFmt.format(now)}
      art={<StitchedEmblem delay={200} />}
      primaryAction={<Link className="button" to="/venta"><Icon name="cart" />Nueva venta</Link>}
      secondaryActions={isAdmin ? [{ label: 'Registrar compra', icon: 'truck', to: '/compras' }] : []}
    />
    <TasksCard tasks={tasks} />
    <div className="kpi-grid" aria-label="Indicadores de la tienda">
      <KpiCard label="Vendido hoy" icon="cash" index={0} value={totalCents / 100} format={formatMoney} to="/ventas" />
      <KpiCard label="Prendas en existencia" icon="tag" index={1} value={stock} to="/inventario?tab=prendas" />
      <KpiCard label="Prendas agotadas" icon="alert" index={2} value={soldOut} to="/inventario?tab=prendas" />
      <KpiCard label="En mi catálogo" icon="share" index={3} value={published} to={isAdmin ? '/catalogo' : '/inventario?tab=prendas'} />
    </div>
    <section className="data-surface" aria-labelledby="today-title">
      <div className="section-heading section-heading-padded">
        <h2 id="today-title">Ventas de hoy</h2>
        <Link className="button button-secondary" to="/ventas">Ver todas</Link>
      </div>
      <DataTable rows={sales} getRowKey={(sale) => sale.folio} columns={columns} caption="Ventas de mostrador de hoy" pageSize={10}
        empty={<EmptyState message="Aún no hay ventas hoy." action={{ label: 'Nueva venta', icon: 'cart', to: '/venta' }} />} />
    </section>
  </>
}
