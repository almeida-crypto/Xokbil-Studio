import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCustomer } from '../src/domain/customers.ts'
import { labelsHtml } from '../src/domain/labels.ts'
import { blankDraft, type Order } from '../src/domain/orders.ts'
import { orderTicketText, saleTicketText, ticketPhone } from '../src/domain/tickets.ts'

const at = '2026-12-25T18:00:00Z'

test('el ticket de venta lleva piezas, descuento, total y forma de pago', () => {
  const text = saleTicketText('Guayaberas Tekit', {
    folio: 'V-2026-001', createdAt: at, customerName: 'Ana', discountCents: 5000, totalCents: 95000,
    lines: [{ garment: 'Guayabera tradicional', size: '40', quantity: 2, lineTotalCents: 100000 }],
    payments: [{ method: 'Efectivo', amountCents: 95000 }],
  }, ' Gracias por su compra. ')
  assert.match(text, /^\*Guayaberas Tekit\*\nTicket de venta V-2026-001\n/)
  assert.match(text, /2 × Guayabera tradicional, talla 40: \$1,000\.00/)
  assert.match(text, /Descuento: -\$50\.00\n\*Total: \$950\.00\*\nEfectivo: \$950\.00\n\nGracias por su compra\.$/)
})

test('el comprobante del pedido muestra el último pago y el saldo', () => {
  const order: Order = {
    id: 'P-2026-004', customer: 'Luis', garment: 'Guayabera · 1 pieza', specs: 'Talla 42', stage: 'En corte', balance: 700,
    sale: { draft: blankDraft, totalCents: 120000, approvedAt: at, payments: [{ cents: 30000, at, kind: 'Anticipo' }, { cents: 20000, at, kind: 'Abono' }] },
  }
  const text = orderTicketText('Taller', order)
  assert.match(text, /Abono recibido el .*: \$200\.00\nTotal del pedido: \$1,200\.00\nPagado: \$500\.00\n\*Saldo pendiente: \$700\.00\*$/)
  assert.match(orderTicketText('Taller', { ...order, balance: 0 }), /\*Pedido liquidado\*$/)
})

test('el teléfono del ticket acepta espacios y la clave de México', () => {
  assert.equal(ticketPhone('999 123 45 67'), '9991234567')
  assert.equal(ticketPhone('+52 999 123 4567'), '9991234567')
  assert.equal(ticketPhone('5215551234567'), '5551234567')
  assert.equal(ticketPhone('5255123456'), '5255123456')
  assert.equal(ticketPhone('12345'), undefined)
  assert.equal(ticketPhone(undefined), undefined)
})

test('un cliente necesita nombre y, si hay teléfono, 10 dígitos', () => {
  assert.deepEqual(parseCustomer({ name: ' Ana ', phone: '(999) 123-4567', usualSize: '38' }), { name: 'Ana', phone: '9991234567', usualSize: '38' })
  assert.deepEqual(parseCustomer({ name: 'Ana', phone: '', usualSize: '' }), { name: 'Ana', phone: '', usualSize: '' })
  assert.ok('message' in parseCustomer({ name: '', phone: '', usualSize: '' }))
  assert.ok('message' in parseCustomer({ name: 'Ana', phone: '99912', usualSize: '' }))
})

test('imprime una etiqueta por copia y protege el texto', () => {
  const item = { code: 'TRAD-40', garment: 'Lino <fino> & fresco', size: '40', unitPriceCents: 89900 }
  const html = labelsHtml([{ item, copies: 3 }, { item: { ...item, code: 'X-1' }, copies: 0 }], 'rollo')
  assert.equal(html.match(/class="label"/g)?.length, 3)
  assert.ok(html.includes('Lino &lt;fino&gt; &amp; fresco') && html.includes('$899.00') && html.includes('size:50mm 30mm'))
  assert.ok(labelsHtml([{ item, copies: 1 }], 'carta').includes('size:letter'))
})
