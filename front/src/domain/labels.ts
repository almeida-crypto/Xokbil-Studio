import { money } from '../lib/format.ts'
import { code128Svg } from './barcode.ts'

export type LabelItem = { code: string; garment: string; size: string; unitPriceCents: number }
/** `rollo`: una etiqueta de 50 × 30 mm por página. `carta`: varias por hoja, para recortar. */
export type LabelPaper = 'rollo' | 'carta'
export const maxLabelCopies = 50

const mm = (value: number) => Math.round(value / 25.4 * 72)
/** Tamaño de página en puntos (72 por pulgada). */
export const labelPages: Record<LabelPaper, { width: number; height: number }> = {
  rollo: { width: mm(50), height: mm(30) }, carta: { width: 612, height: 792 },
}

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** Página imprimible con las etiquetas de código de barras. */
export function labelsHtml(labels: readonly { item: LabelItem; copies: number }[], paper: LabelPaper) {
  const cards = labels.flatMap(({ item, copies }) => {
    const card = `<div class="label">${code128Svg(item.code)}<b>${escapeHtml(item.code)}</b>`
      + `<span>${escapeHtml(item.garment)} · T. ${escapeHtml(item.size)}</span><strong>${money.format(item.unitPriceCents / 100)}</strong></div>`
    return Array.from({ length: Math.max(0, Math.min(maxLabelCopies, copies)) }, () => card)
  })
  const page = paper === 'rollo'
    ? '@page{size:50mm 30mm;margin:0}.label{width:50mm;height:30mm;page-break-after:always}.label:last-child{page-break-after:auto}'
    : '@page{size:letter;margin:10mm}.label{width:50mm;height:30mm;float:left;margin:0 4mm 4mm 0;border:.3mm solid #cfd8d0;page-break-inside:avoid}'
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;padding:0}`
    + `body{font-family:Roboto,Arial,sans-serif;color:#000;background:#fff}.label{overflow:hidden;padding:2mm;text-align:center;line-height:1.2}`
    + `.label svg{display:block;width:46mm;height:12mm;margin:0 auto .6mm}.label b,.label span,.label strong{display:block;white-space:nowrap;overflow:hidden}`
    + `.label b{font-size:2.9mm;letter-spacing:.3mm}.label span{font-size:2.6mm}.label strong{font-size:3.8mm}${page}</style></head><body>${cards.join('')}</body></html>`
}
