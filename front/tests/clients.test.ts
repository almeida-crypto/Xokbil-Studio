import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkReceipt, clientNextStep, requestView, emptyClientProfile, measuresText, parseClientProfile, parseRequestQuote, requestTitle, simpleEmbroidery,
  wholesaleSummary, withEmbroidery,
} from '../src/domain/clients.ts'
import { blankDraft, type OrderCatalog } from '../src/domain/orders.ts'

const catalog: OrderCatalog = {
  fabrics: [{ id: 'lino', name: 'Lino' }],
  threads: [{ id: 'azul', name: 'Azul' }, { id: 'vino', name: 'Vino' }],
  embroideries: [{ id: 'flor', name: 'Flor', blocks: 1 }, { id: 'colibri', name: 'Colibrí', blocks: 3 }],
}

test('el perfil pide nombre y teléfono, y las medidas son opcionales con rango', () => {
  const base = { ...emptyClientProfile, name: ' Ana Prueba ', phone: '999 000 0000' }
  assert.deepEqual(parseClientProfile(base), { name: 'Ana Prueba', phone: '9990000000', usualSize: null, chestCm: null, lengthCm: null, sleeveCm: null })
  assert.equal((parseClientProfile({ ...base, chestCm: '102,5' }) as { chestCm: number }).chestCm, 102.5)
  for (const [field, value] of [['name', 'A'], ['phone', '999'], ['usualSize', '41'], ['chestCm', '20'], ['sleeveCm', '60.25'], ['lengthCm', 'abc']] as const) {
    assert.equal((parseClientProfile({ ...base, [field]: value }) as { field: string }).field, field)
  }
})

test('las medidas solo aparecen si existen', () => {
  assert.equal(measuresText({ chestCm: '102.5', lengthCm: '', sleeveCm: '60' }), 'Mis medidas: pecho 102.5 cm, manga 60 cm.')
  assert.equal(measuresText(emptyClientProfile), '')
})

test('la cotización valida precio, anticipo contra el total y fecha', () => {
  const ok = { unitPrice: '1200', deposit: '', readyOn: '2027-01-15' }
  assert.deepEqual(parseRequestQuote(ok, 2, '2026-12-24'), { unitCents: 120000, depositCents: 0, readyOn: '2027-01-15' })
  assert.ok(!('field' in parseRequestQuote({ ...ok, deposit: '2400' }, 2, '2026-12-24')))
  assert.equal((parseRequestQuote({ ...ok, deposit: '2400.01' }, 2, '2026-12-24') as { field: string }).field, 'deposit')
  assert.equal((parseRequestQuote({ ...ok, unitPrice: '0' }, 2, '2026-12-24') as { field: string }).field, 'unitPrice')
  assert.equal((parseRequestQuote({ ...ok, readyOn: '2026-12-23' }, 2, '2026-12-24') as { field: string }).field, 'readyOn')
})

test('el bordado sencillo se repite en las zonas elegidas y completa los hilos', () => {
  const repeat = () => '2'
  const draft = withEmbroidery({ ...blankDraft, fabricId: 'lino' }, { designId: 'colibri', threadIds: ['vino'], zones: ['chest-right', 'pockets', 'chest-left'] }, catalog, repeat)
  assert.deepEqual(draft.embroideries?.map(({ zone, mirror }) => [zone, mirror]), [['chest-left', false], ['chest-right', true], ['pockets', false]])
  assert.deepEqual(draft.embroideries?.[0].threadIds, ['vino', 'vino', 'vino'])
  assert.deepEqual(simpleEmbroidery(draft).zones, ['chest-left', 'chest-right', 'pockets'])
  const noPockets = withEmbroidery({ ...draft, pockets: 'Sin bolsas' }, simpleEmbroidery(draft), catalog, repeat)
  assert.ok(!noPockets.embroideries?.some(({ zone }) => zone === 'pockets'))
  assert.deepEqual(withEmbroidery(draft, { designId: '', threadIds: [], zones: ['collar'] }, catalog, repeat).embroideries, [])
})

test('el mayoreo suma tallas, ignora ceros y dice cuánto falta', () => {
  const summary = wholesaleSummary({ a: 5, b: 0, c: 4 }, { a: 10000, c: 20000 }, 12)
  assert.deepEqual(summary, { lines: [{ itemId: 'a', quantity: 5 }, { itemId: 'c', quantity: 4 }], pieces: 9, listCents: 130000, missing: 3 })
})

test('el siguiente paso nunca pide dinero antes de aceptar', () => {
  const base = { kind: 'custom', depositCents: 50000 } as const
  assert.match(clientNextStep({ ...base, status: 'quoted' }), /Nada se cobra/)
  assert.match(clientNextStep({ ...base, status: 'accepted' }), /comprobante/)
  assert.doesNotMatch(clientNextStep({ ...base, depositCents: 0, status: 'accepted' }), /Transfiere/)
  assert.match(clientNextStep({ ...base, status: 'confirmed', stage: 'ready' }), /lista/)
})

test('la bandeja del negocio separa lo que le toca de lo que espera al cliente', () => {
  assert.equal(requestView({ status: 'accepted', depositCents: 0 }), 'pending')
  assert.equal(requestView({ status: 'accepted', depositCents: 100 }), 'active')
  assert.equal(requestView({ status: 'receipt', depositCents: 100 }), 'pending')
  assert.equal(requestView({ status: 'quoted' }), 'active')
  assert.equal(requestView({ status: 'cancelled' }), 'closed')
})

test('títulos y comprobantes', () => {
  assert.equal(requestTitle({ kind: 'wholesale', designName: '', snapshot: {}, quantity: 24 }), 'Mayoreo de 24 piezas')
  assert.equal(requestTitle({ kind: 'custom', designName: 'Para la boda', snapshot: {}, quantity: 1 }), 'Para la boda')
  assert.deepEqual(checkReceipt({ size: 10, type: 'application/pdf' }), { extension: 'pdf' })
  assert.ok('message' in checkReceipt({ size: 10, type: 'image/svg+xml' }))
  assert.ok('message' in checkReceipt({ size: 6 * 1024 * 1024, type: 'image/png' }))
})
