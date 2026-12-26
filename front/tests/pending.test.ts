import assert from 'node:assert/strict'
import test from 'node:test'
import type { DashboardSnapshot } from '../../apis/reports'
import { pendingSummary } from '../src/domain/pending.ts'

const snapshot: DashboardSnapshot = {
  orders: [
    { id: 'XOK-1', customer: '', garment: '', specs: '', stage: 'Listo para entrega', balance: 200 },
    { id: 'XOK-2', customer: '', garment: '', specs: '', stage: 'En corte', balance: 0 },
  ],
  settings: {
    address: '', phone: '', email: '', rfc: '', ticketFooter: '', defaultQuoteDays: 15,
    lowStockFabricM: 5, lowStockThreadSpools: 2, lowStockGarments: 2,
  },
  openQuoteRows: [{ status: 'open', valid_until: '2099-01-03' }],
  finishedRows: [{ stock: 0, published: true }, { stock: 9, published: false }],
  fabricsRows: [{ stock_meters: 1, color_hex: null }],
  threadsRows: [],
  hasPriceList: true,
  completedSalesTodayRows: [
    { folio: 'V-1', total_cents: 5000, created_at: '2099-01-01T18:00:00Z' },
    { folio: 'V-0', total_cents: 9900, created_at: '2098-12-31T18:00:00Z' },
  ],
  monthExpensesCount: 1,
  catalogPublished: false,
  openRequests: 2,
}
const ids = (role: 'admin' | 'counter' | 'production', kind: 'maker' | 'reseller') =>
  pendingSummary(snapshot, role, kind, '2099-01-01').tasks.map((task) => task.id)

test('los pendientes de Inicio cambian con el rol y el tipo de negocio', () => {
  assert.deepEqual(ids('admin', 'maker'),
    ['today-sales', 'client-requests', 'ready', 'balance', 'expiring-quotes', 'low-garments', 'low-materials', 'missing-colors', 'publish-catalog'])
  assert.deepEqual(ids('production', 'maker').filter((id) => ['balance', 'today-sales', 'publish-catalog'].includes(id)), [])
  assert.ok(!ids('admin', 'reseller').some((id) => ['ready', 'balance', 'low-materials', 'expiring-quotes'].includes(id)))
})

test('el resumen solo cuenta las ventas de hoy y no las suma a los pendientes', () => {
  const summary = pendingSummary(snapshot, 'admin', 'maker', '2099-01-01')
  assert.deepEqual(summary.todaySales.map((sale) => sale.folio), ['V-1'])
  assert.equal(summary.totalPending, summary.tasks.length - 1)
  assert.deepEqual([summary.finishedStock, summary.soldOut, summary.published], [9, 1, 1])
})
