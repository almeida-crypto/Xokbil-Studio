import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { WorkshopRole } from '../../auth/WorkshopAccess'
import {
  parseFinishedMovement,
  type FinishedGarment, type FinishedMovement, type ManualMovementKind, type ParsedFinishedMovement,
} from '../../domain/finishedGarments'
import type { InventoryCatalog } from '../../domain/inventory'
import { garments, sizes, type Customer } from '../../domain/orders'
import { productProfit, type BusinessKind } from '../../domain/shops'
import { matchesSearch, money } from '../../lib/format'
import { DataTable, type DataTableColumn } from '../../ui/DataTable'
import { DataToolbar } from '../../ui/DataToolbar'
import { Drawer } from '../../ui/Drawer'
import { EmptyState } from '../../ui/EmptyState'
import { fabricTone } from '../../ui/garmentShape'
import { ProductVisual } from '../../ui/ProductVisual'
import { DEFAULT_STOCK_THRESHOLDS, StockBadge } from '../../ui/StockBadge'
import { ProductForm, productFormId, type SaveProduct } from './ProductForm'

const dateTime = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

function MovementHistory({ itemId, stock, load }: {
  itemId: string; stock: number; load: (itemId: string) => Promise<FinishedMovement[]>
}) {
  const [entries, setEntries] = useState<FinishedMovement[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    setFailed(false)
    load(itemId).then((rows) => { if (active) setEntries(rows) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [itemId, stock, load])

  return <div className="adjustment-history">
    <h4>Historial de movimientos</h4>
    {failed ? <p className="hint">No pudimos cargar el historial de movimientos.</p>
      : !entries ? <p className="hint">Cargando movimientos…</p>
      : !entries.length ? <p className="hint">Aún no hay movimientos registrados para esta prenda.</p>
      : <ol className="adjustment-list">
        {entries.map((entry) => <li key={entry.id}>
          <span className="adjustment-change">
            {entry.kind}: {entry.stockBefore} → {entry.stockAfter} ({entry.quantityDelta > 0 ? `+${entry.quantityDelta}` : entry.quantityDelta})
          </span>
          {(entry.unitPriceCents !== undefined || entry.customerName || entry.note) && <span className="adjustment-reason">
            {[
              entry.unitPriceCents !== undefined ? money.format(entry.unitPriceCents / 100) : '',
              entry.customerName ?? '',
              entry.note ?? '',
            ].filter(Boolean).join(' · ')}
          </span>}
          <span className="meta">{dateTime.format(new Date(entry.createdAt))}</span>
        </li>)}
      </ol>}
  </div>
}

export type MoveResult = { stock: number } | { message: string; conflict?: boolean }

const sortOptions = [
  { value: 'code-asc', label: 'Código A–Z' },
  { value: 'stock-asc', label: 'Menor existencia' },
  { value: 'stock-desc', label: 'Mayor existencia' },
  { value: 'price-desc', label: 'Mayor precio' },
] as const

export function FinishedGarmentsPanel({
  items, catalog, customers, role, business = 'maker', costs = {}, onSave, onMove, loadMovements,
  createOpen = false, onCreateOpenChange, lowStockThreshold = DEFAULT_STOCK_THRESHOLDS.garments,
  onSellGarment,
}: {
  items: FinishedGarment[]
  catalog: InventoryCatalog
  customers: Customer[]
  role: WorkshopRole
  business?: BusinessKind
  /** Último costo de compra por prenda; solo llega para Administración. */
  costs?: Readonly<Record<string, number>>
  onSave?: SaveProduct
  onMove: (item: FinishedGarment, movement: ParsedFinishedMovement) => Promise<MoveResult>
  loadMovements: (itemId: string) => Promise<FinishedMovement[]>
  createOpen?: boolean
  onCreateOpenChange?: (open: boolean) => void
  lowStockThreshold?: number
  /** En fase 4 (paso 4) redirige Vender al punto de venta con la prenda preseleccionada. */
  onSellGarment?: (item: FinishedGarment) => void
}) {
  const [codeQuery, setCodeQuery] = useState('')
  const [garmentFilter, setGarmentFilter] = useState('')
  const [sizeFilter, setSizeFilter] = useState('')
  const [fabricFilter, setFabricFilter] = useState('')
  const [designFilter, setDesignFilter] = useState('')
  const [sortBy, setSortBy] = useState<string>('code-asc')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [detailItemId, setDetailItemId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activeKind, setActiveKind] = useState<ManualMovementKind | null>(null)
  const [notice, setNotice] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  const detailItem = detailItemId ? items.find((item) => item.id === detailItemId) : undefined
  const editingItem = editingId ? items.find((item) => item.id === editingId) : undefined
  const detailProfit = detailItem && productProfit(detailItem.unitPriceCents, costs[detailItem.id])

  const visible = useMemo(() => {
    const filtered = items.filter((item) =>
      matchesSearch(`${item.code} ${item.title ?? ''} ${item.garment} ${item.fabricName} ${item.embroideryNote}`, codeQuery)
      && (!garmentFilter || item.garment === garmentFilter)
      && (!sizeFilter || item.size === sizeFilter)
      && (!fabricFilter || item.fabricId === fabricFilter)
      && (!designFilter || (designFilter === 'none' ? !item.designId : item.designId === designFilter)))
    return filtered.slice().sort((a, b) => {
      if (sortBy === 'stock-asc') return a.stock - b.stock
      if (sortBy === 'stock-desc') return b.stock - a.stock
      if (sortBy === 'price-desc') return b.unitPriceCents - a.unitPriceCents
      return a.code.localeCompare(b.code, 'es-MX')
    })
  }, [items, codeQuery, garmentFilter, sizeFilter, fabricFilter, designFilter, sortBy])

  const filterCount = [garmentFilter, sizeFilter, fabricFilter, designFilter].filter(Boolean).length

  const roleActions: readonly { kind: ManualMovementKind; label: string }[] = role === 'admin'
    ? [
      { kind: 'Venta', label: 'Vender' },
      { kind: 'Devolución', label: 'Devolución' },
      ...(business === 'maker' ? [{ kind: 'Producción terminada', label: 'Producción' } as const] : []),
      { kind: 'Ajuste', label: 'Ajuste' },
    ]
    : role === 'counter'
      ? [{ kind: 'Venta', label: 'Vender' }, { kind: 'Devolución', label: 'Devolución' }]
      : [{ kind: 'Producción terminada', label: 'Producción terminada' }]

  async function submitMove(item: FinishedGarment, kind: ManualMovementKind, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const parsed = parseFinishedMovement(kind, {
      quantity: String(form.get('quantity') ?? ''),
      unitPrice: kind === 'Venta' ? String(form.get('unitPrice') ?? '') : undefined,
      customerId: String(form.get('customerId') ?? ''),
      note: String(form.get('note') ?? ''),
    }, item.stock)
    if ('field' in parsed) {
      setProblem(parsed.message)
      return
    }
    setSaving(true)
    setProblem('')
    setNotice('')
    try {
      const result = await onMove(item, parsed)
      if ('message' in result) {
        setProblem(result.message)
        return
      }
      setActiveKind(null)
      setNotice(`${kind} registrada en ${item.code}. Existencia actual: ${result.stock}.`)
    } catch {
      setProblem('No pudimos registrar el movimiento. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  function openDetail(item: FinishedGarment, initialKind: ManualMovementKind | null = null) {
    if (initialKind === 'Venta' && onSellGarment) {
      onSellGarment(item)
      return
    }
    setProblem('')
    setDetailItemId(item.id)
    setActiveKind(initialKind)
  }

  function closeForm() {
    if (saving) return
    setEditingId(null)
    onCreateOpenChange?.(false)
  }

  const columns: DataTableColumn<FinishedGarment>[] = [
    {
      key: 'thumb',
      header: 'Vista',
      width: '56px',
      mobileRole: 'thumb',
      render: (item) => <span className="table-thumb" aria-hidden="true">
        <ProductVisual product={item} />
      </span>,
    },
    {
      key: 'code',
      header: 'Código y prenda',
      mobileRole: 'primary',
      render: (item) => <div className="table-cell-stack">
        <strong>{item.code}</strong>
        <span className="meta">{item.title ?? item.garment}{item.designName ? ` · ${item.designName}` : ''}{item.published ? ' · En catálogo' : ''}</span>
      </div>,
    },
    {
      key: 'size',
      header: 'Talla',
      width: '80px',
      hideOnTablet: true,
      mobileRole: 'meta',
      render: (item) => item.size,
    },
    {
      key: 'fabric',
      header: 'Tela',
      hideOnTablet: true,
      mobileRole: 'meta',
      render: (item) => {
        const swatch = fabricTone(item.fabricName, item.fabricColorHex).fill
        return <span>
          <span className="material-swatch" style={{ background: swatch }} aria-hidden="true" /> {item.fabricName}
        </span>
      },
    },
    {
      key: 'stock',
      header: 'Existencia',
      width: '155px',
      mobileRole: 'status',
      render: (item) => <StockBadge quantity={item.stock} threshold={lowStockThreshold} unit={item.stock === 1 ? 'pza' : 'pzas'} />,
    },
    {
      key: 'price',
      header: 'Precio',
      align: 'end',
      width: '120px',
      mobileRole: 'value',
      render: (item) => money.format(item.unitPriceCents / 100),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'end',
      width: '185px',
      mobileRole: 'action',
      render: (item) => <div className="table-cell-actions">
        {(role === 'admin' || role === 'counter') && <button type="button" className="button button-secondary"
          disabled={item.stock === 0}
          onClick={() => openDetail(item, 'Venta')}>
          Vender
        </button>}
        <button type="button" className="button button-secondary" onClick={() => openDetail(item, null)}>
          Detalle
        </button>
      </div>,
    },
  ]

  return <>
    {notice && <p className="meta" role="status" style={{ marginBottom: 12 }}>{notice}</p>}
    <section className="data-surface" aria-label="Catálogo de prendas terminadas">
      <DataToolbar
        search={{
          id: 'fg-search',
          label: 'Buscar por código, prenda, tela o bordado',
          value: codeQuery,
          onChange: setCodeQuery,
        }}
        filters={{
          activeCount: filterCount,
          content: <>
            <div className="field">
              <label htmlFor="fg-garment">Prenda</label>
              <select id="fg-garment" value={garmentFilter} onChange={(event) => setGarmentFilter(event.target.value)}>
                <option value="">Todas</option>
                {garments.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fg-size">Talla</label>
              <select id="fg-size" value={sizeFilter} onChange={(event) => setSizeFilter(event.target.value)}>
                <option value="">Todas</option>
                {sizes.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            {business === 'maker' && <div className="field">
              <label htmlFor="fg-fabric">Tela</label>
              <select id="fg-fabric" value={fabricFilter} onChange={(event) => setFabricFilter(event.target.value)}>
                <option value="">Todas</option>
                {catalog.fabrics.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
              </select>
            </div>}
            {business === 'maker' && <div className="field">
              <label htmlFor="fg-design">Bordado</label>
              <select id="fg-design" value={designFilter} onChange={(event) => setDesignFilter(event.target.value)}>
                <option value="">Todos</option>
                <option value="none">Sin bordado</option>
                {catalog.embroideries.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
              </select>
            </div>}
          </>,
          onClear: () => {
            setGarmentFilter('')
            setSizeFilter('')
            setFabricFilter('')
            setDesignFilter('')
          },
        }}
        sort={{ options: sortOptions, value: sortBy, onChange: setSortBy }}
        countText={`${visible.length} ${visible.length === 1 ? 'prenda' : 'prendas'}${selectedIds.size ? ` · ${selectedIds.size} sel.` : ''}`}
      />
      <DataTable
        rows={visible}
        getRowKey={(item) => item.id}
        columns={columns}
        caption="Prendas terminadas en existencia"
        selectable={{
          selectedKeys: selectedIds,
          onChange: setSelectedIds,
          getRowLabel: (item) => `${item.code} ${item.garment}`,
        }}
        empty={items.length
          ? <EmptyState
            message="No hay prendas que coincidan con los filtros."
            action={{
              label: 'Limpiar filtros',
              variant: 'secondary',
              onClick: () => { setCodeQuery(''); setGarmentFilter(''); setSizeFilter(''); setFabricFilter(''); setDesignFilter('') },
            }}
          />
          : <EmptyState
            message="Aún no hay prendas registradas."
            action={onSave
              ? { label: 'Nueva prenda', icon: 'plus', onClick: () => { setProblem(''); onCreateOpenChange?.(true) } }
              : undefined}
          />}
      />
    </section>

    <Drawer
      open={Boolean(onSave && (createOpen || editingItem))}
      title={editingItem ? `Editar ${editingItem.code}` : 'Nueva prenda'}
      subtitle={editingItem ? 'La existencia se cambia con movimientos o compras.' : 'Se crea con 0 piezas; súmalas con una compra o un movimiento.'}
      onClose={closeForm}
      footer={<>
        <button type="button" className="button button-secondary" disabled={saving} onClick={closeForm}>Cancelar</button>
        <button type="submit" form={productFormId} className="button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar prenda'}</button>
      </>}
    >
      {onSave && <ProductForm key={editingItem?.id ?? 'nueva'} item={editingItem} catalog={catalog} onSave={onSave} onSaving={setSaving}
        onSaved={(code) => {
          setNotice(editingItem ? `Cambios guardados en ${code}.` : `Prenda ${code} dada de alta con existencia 0.`)
          setEditingId(null)
          onCreateOpenChange?.(false)
        }} />}
    </Drawer>

    <Drawer
      open={Boolean(detailItem)}
      title={detailItem ? `${detailItem.code} · ${detailItem.title ?? detailItem.garment}` : 'Prenda'}
      subtitle={detailItem ? `Talla ${detailItem.size} · ${money.format(detailItem.unitPriceCents / 100)}` : undefined}
      onClose={() => { if (!saving) { setDetailItemId(null); setActiveKind(null); setProblem('') } }}
      footer={activeKind && detailItem ? <>
        <button type="button" className="button button-secondary" disabled={saving} onClick={() => { setActiveKind(null); setProblem('') }}>Volver</button>
        <button type="submit" form="fg-move-form" className="button" disabled={saving}>{saving ? 'Guardando…' : 'Confirmar movimiento'}</button>
      </> : undefined}
    >
      {detailItem && <>
        <div className="quote-garment-preview">
          <ProductVisual product={detailItem} alt={`Foto de ${detailItem.code}`} />
        </div>
        <dl className="client-facts">
          <div><dt>Existencia</dt><dd><StockBadge quantity={detailItem.stock} threshold={lowStockThreshold} unit={detailItem.stock === 1 ? 'pza' : 'pzas'} /></dd></div>
          <div><dt>Tela</dt><dd><span className="material-swatch" style={{ background: fabricTone(detailItem.fabricName, detailItem.fabricColorHex).fill }} aria-hidden="true" /> {detailItem.fabricName}</dd></div>
          {detailProfit && <div><dt>Costo y ganancia</dt><dd>{money.format((costs[detailItem.id] ?? 0) / 100)} · {detailProfit.cents < 0 ? 'Pierdes' : 'Ganas'} {money.format(Math.abs(detailProfit.cents) / 100)} ({detailProfit.percent} %)</dd></div>}
          <div><dt>Detalles</dt><dd>{detailItem.collar} · Manga {detailItem.sleeve.toLowerCase()}</dd></div>
          <div><dt>Bordado</dt><dd>{detailItem.designName ? `${detailItem.designName}${detailItem.embroideryNote ? ` · ${detailItem.embroideryNote}` : ''}` : (detailItem.embroideryNote || 'Sin bordado')}</dd></div>
        </dl>

        <div className="preview-actions" role="group" aria-label="Registrar movimiento">
          {roleActions.map(({ kind, label }) => <button key={kind} type="button"
            className="button button-secondary"
            disabled={saving || (kind === 'Venta' && detailItem.stock === 0)}
            aria-pressed={activeKind === kind}
            onClick={() => {
              if (kind === 'Venta' && onSellGarment) {
                setDetailItemId(null)
                onSellGarment(detailItem)
                return
              }
              setProblem('')
              setActiveKind(activeKind === kind ? null : kind)
            }}>
            {label}
          </button>)}
          {onSave && <button type="button" className="button button-secondary" disabled={saving} onClick={() => {
            setDetailItemId(null)
            setActiveKind(null)
            setEditingId(detailItem.id)
          }}>Editar</button>}
        </div>

        {activeKind && <form id="fg-move-form" className="workflow-card inset" onSubmit={(event) => void submitMove(detailItem, activeKind, event)} noValidate>
          <h3>{activeKind}</h3>
          <div className="field">
            <label htmlFor={`fg-qty-${detailItem.id}`}>{activeKind === 'Ajuste' ? 'Cambio neto (+ o -)' : 'Cantidad'}</label>
            <input id={`fg-qty-${detailItem.id}`} name="quantity" type="number"
              min={activeKind === 'Ajuste' ? undefined : 1}
              max={activeKind === 'Venta' ? detailItem.stock : undefined}
              defaultValue="1" required />
          </div>
          {activeKind === 'Venta' && <div className="field">
            <label htmlFor={`fg-price-${detailItem.id}`}>Precio unitario (MXN)</label>
            <input id={`fg-price-${detailItem.id}`} name="unitPrice" inputMode="decimal"
              defaultValue={(detailItem.unitPriceCents / 100).toFixed(2)} required />
          </div>}
          {(activeKind === 'Venta' || activeKind === 'Devolución') && customers.length > 0 && <div className="field">
            <label htmlFor={`fg-customer-${detailItem.id}`}>Cliente (opcional)</label>
            <select id={`fg-customer-${detailItem.id}`} name="customerId" defaultValue="">
              <option value="">Sin cliente registrado</option>
              {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </div>}
          <div className="field">
            <label htmlFor={`fg-note-${detailItem.id}`}>{activeKind === 'Ajuste' ? 'Motivo del ajuste' : 'Nota (opcional)'}</label>
            <input id={`fg-note-${detailItem.id}`} name="note" maxLength={200} required={activeKind === 'Ajuste'} />
          </div>
          {problem && <p className="field-error" role="alert">{problem}</p>}
        </form>}

        <MovementHistory itemId={detailItem.id} stock={detailItem.stock} load={loadMovements} />
      </>}
    </Drawer>
  </>
}
