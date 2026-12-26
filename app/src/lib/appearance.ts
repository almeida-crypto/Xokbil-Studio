import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'
import { Appearance } from 'react-native'

/** Tema elegido en este celular. `auto` sigue el tema del sistema. */
export type ThemeChoice = 'auto' | 'light' | 'dark'
const storageKey = 'xokbil-tema'
let choice: ThemeChoice = 'auto'
const watchers = new Set<() => void>()

function apply(next: ThemeChoice) {
  choice = next
  // Cambia también lo que dibuja Android: calendario, teclado y avisos.
  Appearance.setColorScheme(next === 'auto' ? 'unspecified' : next)
  watchers.forEach((run) => run())
}

/** Recupera el tema antes de mostrar la primera pantalla, para que no parpadee. */
export async function restoreTheme() {
  const saved = await AsyncStorage.getItem(storageKey).catch(() => null)
  if (saved === 'light' || saved === 'dark') apply(saved)
}

export function setTheme(next: ThemeChoice) {
  apply(next)
  void AsyncStorage.setItem(storageKey, next).catch(() => undefined)
}

const watch = (run: () => void) => { watchers.add(run); return () => { watchers.delete(run) } }
export const useThemeChoice = () => useSyncExternalStore(watch, () => choice)
