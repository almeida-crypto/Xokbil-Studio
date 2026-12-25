import { toCsv, type CsvColumn } from '../domain/csv'

export { todayMerida } from './format'

/** Descarga un archivo CSV UTF-8 con BOM generado por las reglas puras de dominio. */
export function downloadCsv<Row>(filename: string, rows: readonly Row[], columns: readonly CsvColumn<Row>[]) {
  const csv = toCsv(rows, columns)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Suma o resta días a una fecha calendario YYYY-MM-DD. */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}
