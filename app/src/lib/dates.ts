const zone = 'America/Merida'
const day = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone })
const moment = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: zone })
const today = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })

export const shortDay = (iso: string) => day.format(new Date(iso))
export const shortMoment = (iso: string) => moment.format(new Date(iso))
export const longToday = () => today.format(new Date())
