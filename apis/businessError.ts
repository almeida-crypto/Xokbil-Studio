/** Mensaje de negocio que Supabase devuelve desde sus funciones (validación o permiso). */
export function businessError(failure: unknown) {
  if (!failure || typeof failure !== 'object' || !('code' in failure) || !('message' in failure)) return undefined
  return (failure.code === '22023' || failure.code === '42501') && typeof failure.message === 'string'
    ? failure.message : undefined
}
