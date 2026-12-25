import { useCallback, useRef, useState } from 'react'
import { failureText } from './feedback'

/** Ejecuta una acción a la vez y guarda su error para mostrarlo en la pantalla. */
export function useAction() {
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const busy = useRef(false)
  const run = useCallback(async (name: string, action: () => Promise<void>, fallback: string) => {
    if (busy.current) return
    busy.current = true
    setPending(name)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(failureText(failure, fallback))
    } finally {
      busy.current = false
      setPending('')
    }
  }, [])
  return { pending, error, setError, run }
}
