import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkProductPhoto, fitsBusiness, groupCatalog, parseProduct, parseShopProfile, productProfit, shopUrl, shopWhatsAppUrl,
  type ProductInput, type PublicProduct,
} from '../src/domain/shops.ts'

const input: ProductInput = {
  code: 'REV-01', title: '', description: '', garment: 'Guayabera tradicional', size: '40', fabricId: '', fabricName: 'Lino blanco',
  colorHex: '#ffffff', collar: 'Camisero', sleeve: 'Larga', designId: '', embroideryNote: '', unitPrice: '890', published: true,
}
const product: PublicProduct = {
  id: 'a', code: 'A-40', description: '', garment: 'Guayabera tradicional', size: '40', fabricName: 'Lino blanco', collar: 'Camisero',
  sleeve: 'Larga', embroideryNote: '', unitPriceCents: 89000, available: false,
}

test('la tienda que revende no ve producción, materiales ni pedidos a medida', () => {
  for (const path of ['/pedidos', '/pedidos/configurador', '/pedidos?vista=cotizaciones', '/produccion', '/fichas/TK-1',
    '/inventario?tab=telas', '/inventario?tab=bordados', '/preferencias?tab=precios', '/clientes?vista=por-cobrar']) {
    assert.equal(fitsBusiness('reseller', path), false, path)
    assert.equal(fitsBusiness('maker', path), true, path)
  }
  for (const path of ['/', '/venta', '/inventario?tab=prendas', '/inventario?tab=etiquetas', '/clientes', '/compras', '/catalogo']) {
    assert.equal(fitsBusiness('reseller', path), true, path)
  }
})

test('un producto acepta tela del inventario o tela escrita, nunca ambas ni ninguna', () => {
  const written = parseProduct(input, [], [])
  assert.ok(!('field' in written))
  assert.deepEqual([written.fabricId, written.fabricName, written.colorHex, written.unitCents], [null, 'Lino blanco', '#FFFFFF', 89000])
  const stocked = parseProduct({ ...input, fabricId: 'f1' }, ['f1'], [])
  assert.ok(!('field' in stocked))
  assert.deepEqual([stocked.fabricId, stocked.fabricName], ['f1', null])
  const none = parseProduct({ ...input, fabricName: ' ' }, [], [])
  assert.ok('field' in none && none.field === 'fabricName')
  const foreign = parseProduct({ ...input, fabricId: 'otro' }, ['f1'], [])
  assert.ok('field' in foreign && foreign.field === 'fabricId')
})

test('no se publica una prenda sin precio', () => {
  const free = parseProduct({ ...input, unitPrice: '0' }, [], [])
  assert.ok('field' in free && free.field === 'unitPrice')
  assert.ok(!('field' in parseProduct({ ...input, unitPrice: '0', published: false }, [], [])))
})

test('la ganancia por prenda sale del precio menos el último costo de compra', () => {
  assert.equal(productProfit(89000, undefined), undefined)
  assert.deepEqual(productProfit(100000, 60000), { cents: 40000, percent: 40 })
  assert.deepEqual(productProfit(50000, 60000), { cents: -10000, percent: -20 })
  assert.deepEqual(productProfit(0, 100), { cents: -100, percent: 0 })
})

test('el catálogo junta las tallas de un mismo modelo y ordena primero lo disponible', () => {
  const models = groupCatalog([
    product,
    { ...product, id: 'b', code: 'A-38', size: '38', unitPriceCents: 85000, available: true, photoUrl: 'https://fotos.test/b.jpg' },
    { ...product, id: 'c', code: 'B-40', sleeve: 'Corta', title: 'Agotada de lino' },
  ])
  assert.equal(models.length, 2)
  assert.deepEqual(models[0].sizes.map(({ size, available }) => [size, available]), [['38', true], ['40', false]])
  assert.deepEqual([models[0].fromCents, models[0].toCents, models[0].cover.id], [85000, 89000, 'b'])
  assert.equal(models[0].name, 'Guayabera tradicional en lino blanco')
  assert.deepEqual([models[1].name, models[1].available], ['Agotada de lino', false])
})

test('publicar la tienda exige ciudad y un WhatsApp completo', () => {
  const profile = { published: true, headline: '', city: 'Mérida', address: '', hours: '', whatsapp: '999 123 4567' }
  const valid = parseShopProfile(profile)
  assert.ok(!('field' in valid) && valid.whatsapp === '9991234567')
  const noCity = parseShopProfile({ ...profile, city: ' ' })
  assert.ok('field' in noCity && noCity.field === 'city')
  const short = parseShopProfile({ ...profile, whatsapp: '999' })
  assert.ok('field' in short && short.field === 'whatsapp')
})

test('los enlaces públicos y de WhatsApp llevan sus datos codificados', () => {
  assert.equal(shopUrl('https://ejemplo.mx/', 'tienda-merida'), 'https://ejemplo.mx/#/tienda/tienda-merida')
  assert.equal(shopWhatsAppUrl('9991234567', 'Hola & adiós'), 'https://wa.me/529991234567?text=Hola%20%26%20adi%C3%B3s')
})

test('la foto de producto se limita a imágenes de hasta 5 MB', () => {
  assert.deepEqual(checkProductPhoto({ size: 10, type: 'image/jpeg' }), { extension: 'jpg' })
  assert.ok('message' in checkProductPhoto({ size: 10, type: 'image/gif' }))
  assert.ok('message' in checkProductPhoto({ size: 6 * 1024 * 1024, type: 'image/png' }))
})
