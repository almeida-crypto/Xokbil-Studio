// tests/fase4.test.ts
import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSalePayments, discountFrom, cartTotals, changeDue, stockLevel, validateCart, type CartLine } from '../src/domain/sales.ts'
import { agingBucket } from '../src/domain/reports.ts'
import { code128BValues, code128Svg } from '../src/domain/barcode.ts'
import { toCsv } from '../src/domain/csv.ts'

const line: CartLine = { itemId: 'a', quantity: 2, unitCents: 1000, expectedStock: 5 }

test('carrito usa centavos enteros, aplica descuento y admite total cero', () => {
  assert.deepEqual(cartTotals([line], 200), { subtotal: 2000, discount: 200, total: 1800 })
  assert.deepEqual(cartTotals([line], 2000), { subtotal: 2000, discount: 2000, total: 0 })
  assert.deepEqual(cartTotals([], 0), { subtotal: 0, discount: 0, total: 0 })
  assert.throws(() => cartTotals([line], 2001))
  assert.throws(() => cartTotals([line], -1))
  assert.throws(() => cartTotals([{ ...line, quantity: 1.5 }], 0))
  assert.throws(() => cartTotals([{ ...line, quantity: 2147483647, unitCents: 2147483647 }], 0))
  assert.throws(() => cartTotals([line, line], 0))
})

test('valida catálogo, existencia vigente, duplicados y límite de 50 líneas', () => {
  assert.equal(validateCart([line], new Map([['a', 5]])), undefined)
  assert.match(validateCart([line], new Map())!, /catálogo/)
  assert.match(validateCart([line], new Map([['a', 4]]))!, /existencia cambió/)
  assert.match(validateCart([{ ...line, quantity: 6 }], new Map([['a', 5]]))!, /supera/)
  assert.match(validateCart([line, line], new Map([['a', 5]]))!, /repetidas/)
  assert.ok(validateCart([], new Map()))
  assert.ok(validateCart(Array.from({ length: 51 }, (_, index) => ({ ...line, itemId: String(index) })), new Map()))
})

test('cambio de efectivo y pago dividido', () => {
  assert.equal(changeDue(1800, 2000), 200)
  assert.equal(changeDue(1000, 1200), 200)
  assert.equal(changeDue(1000, 1000), 0)
  assert.throws(() => changeDue(1000, 999))
  assert.throws(() => changeDue(10.5, 20))
})

test('StockBadge contempla el umbral inclusivo y los metros decimales', () => {
  assert.equal(stockLevel(0, 2), 'out')
  assert.equal(stockLevel(1, 2), 'low')
  assert.equal(stockLevel(2, 2), 'low')
  assert.equal(stockLevel(2.001, 2), 'ok')
  assert.throws(() => stockLevel(-1, 2))
  assert.throws(() => stockLevel(2, NaN))
})

test('antigüedad al corte respeta fechas reales, límites y años bisiestos', () => {
  assert.equal(agingBucket('2026-11-16', '2026-12-01'), '0-15')
  assert.equal(agingBucket('2026-11-15', '2026-12-01'), '16-30')
  assert.equal(agingBucket('2026-11-01', '2026-12-01'), '16-30')
  assert.equal(agingBucket('2026-10-31', '2026-12-01'), '31+')
  assert.equal(agingBucket('2024-02-29', '2024-03-01'), '0-15')
  assert.throws(() => agingBucket('2026-02-29', '2026-03-01'))
  assert.throws(() => agingBucket('2026-12-02', '2026-12-01'))
})

test('Code 128-B conserva datos, checksum módulo 103, inicio y stop', () => {
  assert.deepEqual(code128BValues('AB'), [104, 33, 34, 102, 106])
  assert.deepEqual(code128BValues('A'), [104, 33, 34, 106])
  assert.throws(() => code128BValues(''))
  assert.throws(() => code128BValues('Niño'))
  assert.throws(() => code128BValues('A\n'))
  for (let code = 32; code <= 126; code++) {
    const text = String.fromCharCode(code)
    const values = code128BValues(text)
    assert.equal(values[1], code - 32)
    assert.equal(values[2], (104 + code - 32) % 103)
    assert.match(code128Svg(text), /viewBox="0 0 66 50"/)
  }
})

test('SVG de AB dibuja los codewords correctos y las zonas silenciosas', () => {
  const svg = code128Svg('AB')
  assert.match(svg, /viewBox="0 0 77 50"/)
  // Cada codeword normal ocupa 11 módulos; stop ocupa 13. Los extremos tienen 10.
  const rects = [...svg.matchAll(/<rect x="(\d+)" y="0" width="(\d+)" height="50"\/>/g)]
    .map(([, x, width]) => [Number(x), Number(width)])
  assert.equal(rects[0][0], 10)
  // Patrones conocidos del start B, A, B, checksum 102 y stop.
  const codewords = ['211214','111323','131123','411131','2331112']
  const reference: number[][] = []
  let x = 10
  for (const pattern of codewords) {
    for (const [i, digit] of [...pattern].entries()) {
      if (i % 2 === 0) reference.push([x, Number(digit)])
      x += Number(digit)
    }
  }
  assert.equal(x + 10, 77)
  assert.deepEqual(rects, reference)
  assert.match(code128Svg('<&"'), /&lt;&amp;&quot;/)
})

test('CSV BOM, comas, comillas, saltos de línea y protección de fórmulas', () => {
  const result = toCsv([{ code: 'A,"1"', name: 'Lino\nblanco', amount: -5, note: '=1+2' }], [
    { header: 'Código', value: row => row.code },
    { header: 'Nombre', value: row => row.name },
    { header: 'Importe', value: row => row.amount },
    { header: 'Nota', value: row => row.note },
  ])
  assert.equal(result, '\uFEFF"Código","Nombre","Importe","Nota"\r\n"A,""1""","Lino\nblanco","-5","\'=1+2"\r\n')
  assert.equal(toCsv([{ value: ' +CMD' }, { value: null }], [{ header: 'Texto', value: row => row.value }]),
    '\uFEFF"Texto"\r\n"\' +CMD"\r\n""\r\n')
})

test('el cobro arma uno o dos pagos y exige que el efectivo alcance', () => {
  const form = { split: false, method1: 'Efectivo', amount1: '', cash1: '', method2: 'Tarjeta', cash2: '' } as const
  assert.deepEqual(buildSalePayments(0, form), [])
  assert.deepEqual(buildSalePayments(10_000, form), [{ method: 'Efectivo', amountCents: 10_000, cashReceivedCents: 10_000 }])
  assert.deepEqual(buildSalePayments(10_000, { ...form, method1: 'Transferencia' }), [{ method: 'Transferencia', amountCents: 10_000 }])
  assert.match(String(buildSalePayments(10_000, { ...form, cash1: '99' })), /cubrir el total/)
  assert.deepEqual(buildSalePayments(10_000, { ...form, split: true, amount1: '40', cash1: '50' }),
    [{ method: 'Efectivo', amountCents: 4_000, cashReceivedCents: 5_000 }, { method: 'Tarjeta', amountCents: 6_000 }])
  assert.match(String(buildSalePayments(10_000, { ...form, split: true, amount1: '100' })), /menor que el total/)
})

test('el descuento acepta pesos o porcentaje y rechaza lo que no es un número', () => {
  assert.equal(discountFrom('', 'mxn', 10_000), 0)
  assert.equal(discountFrom('12.50', 'mxn', 10_000), 1_250)
  assert.equal(discountFrom('15', 'pct', 9_990), 1_499)
  assert.equal(discountFrom('101', 'pct', 10_000), undefined)
  assert.equal(discountFrom('-5', 'mxn', 10_000), undefined)
  assert.equal(discountFrom('abc', 'pct', 10_000), undefined)
})
