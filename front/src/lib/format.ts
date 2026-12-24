export const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

/** Búsqueda sin distinguir mayúsculas ni acentos. */
export function matchesSearch(value: string, query: string) {
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es-MX')
  return normalize(value).includes(normalize(query.trim()))
}

const longDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
/** Fecha sin hora (AAAA-MM-DD) en palabras, sin cambiar de día por la zona horaria. */
export function formatDay(iso: string) {
  return longDay.format(new Date(`${iso}T00:00:00Z`))
}
