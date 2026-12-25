import type { NewClientRequest } from '../../../apis/clients'

type Content = NewClientRequest extends infer Request ? Request extends unknown ? Omit<Request, 'name' | 'note'> : never : never

/** Lo que se está por enviar. Vive en memoria mientras la persona entra o crea su cuenta. */
export type Outgoing = {
  /** Se conserva entre reintentos para no duplicar la solicitud. */
  id: string
  slug: string
  shopName: string
  title: string
  summary: string
  content: Content
  name: string
  note: string
  /** Permite guardar sin enviar. */
  canSave: boolean
  /** La solicitud ya quedó guardada: la siguiente usa otro identificador. */
  onDone: (sent: boolean) => void
}

let current: Outgoing | undefined
export const prepare = (outgoing: Outgoing) => { current = outgoing }
export const outgoing = () => current
export const clearOutgoing = () => { current = undefined }
