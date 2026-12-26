import type { Customer } from './orders.ts'

/** Revisa los datos de un cliente nuevo. El teléfono es opcional, pero completo. */
export function parseCustomer(input: { name: string; phone: string; usualSize: string }): Omit<Customer, 'id'> | { message: string } {
  const name = input.name.trim()
  const phone = input.phone.trim()
  const digits = phone.replace(/\D/g, '')
  if (!name || (phone && (!/^[\d\s()-]+$/.test(phone) || digits.length !== 10))) {
    return { message: 'Escribe un nombre y, si agregas teléfono, usa 10 dígitos.' }
  }
  return { name, phone: digits, usualSize: input.usualSize }
}
