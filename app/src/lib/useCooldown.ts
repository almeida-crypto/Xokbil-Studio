import { useCallback, useEffect, useState } from 'react'

/** Segundos que faltan para poder pedir otro código. */
export function useCooldown(initial = 0) {
  const [until, setUntil] = useState(() => Date.now() + initial * 1000)
  const [now, setNow] = useState(() => Date.now())
  const seconds = Math.max(0, Math.ceil((until - now) / 1000))
  useEffect(() => {
    if (!seconds) return
    const timer = setTimeout(() => setNow(Date.now()), 1000)
    return () => clearTimeout(timer)
  }, [seconds, now])
  const start = useCallback(() => { setNow(Date.now()); setUntil(Date.now() + 60_000) }, [])
  return { seconds, start }
}
