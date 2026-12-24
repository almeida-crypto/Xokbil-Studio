import assert from 'node:assert/strict'
import test from 'node:test'
import {
  finishedStockBadge, parseFinishedMovement,
} from '../src/domain/finishedGarments.ts'

test('las alertas de prendas terminadas marcan Agotada y Pocas cuando quedan 2 o menos', () => {
  assert.equal(finishedStockBadge(0), 'Agotada')
  assert.equal(finishedStockBadge(1), 'Pocas')
  assert.equal(finishedStockBadge(2), 'Pocas')
  assert.equal(finishedStockBadge(3), undefined)
})

test('la validación de venta impide vender sin existencia o sin precio', () => {
  const ok = parseFinishedMovement('Venta', { quantity: '2', unitPrice: '950.00', customerId: 'c1' }, 3)
  assert.equal('field' in ok, false)
  if (!('field' in ok)) {
    assert.equal(ok.quantity, 2)
    assert.equal(ok.unitPriceCents, 95000)
    assert.equal(ok.customerId, 'c1')
  }

  const noStock = parseFinishedMovement('Venta', { quantity: '4', unitPrice: '950' }, 3)
  assert.equal('field' in noStock && noStock.field, 'quantity')

  const soldOut = parseFinishedMovement('Venta', { quantity: '1', unitPrice: '950' }, 0)
  assert.equal('field' in soldOut && soldOut.field, 'quantity')

  const noPrice = parseFinishedMovement('Venta', { quantity: '1', unitPrice: '' }, 2)
  assert.equal('field' in noPrice && noPrice.field, 'unitPrice')
})

test('los ajustes exigen nota y no permiten existencia negativa', () => {
  const missingNote = parseFinishedMovement('Ajuste', { quantity: '-1', note: '   ' }, 2)
  assert.equal('field' in missingNote && missingNote.field, 'note')

  const negativeResult = parseFinishedMovement('Ajuste', { quantity: '-3', note: 'Conteo físico' }, 2)
  assert.equal('field' in negativeResult && negativeResult.field, 'quantity')

  const validAdjustment = parseFinishedMovement('Ajuste', { quantity: '-1', note: 'Prenda de muestra' }, 2)
  assert.equal('field' in validAdjustment, false)

  const production = parseFinishedMovement('Producción terminada', { quantity: '3' }, 0)
  assert.equal('field' in production, false)

  const returned = parseFinishedMovement('Devolución', { quantity: '1', note: 'Cambio de talla' }, 1)
  assert.equal('field' in returned, false)
})
