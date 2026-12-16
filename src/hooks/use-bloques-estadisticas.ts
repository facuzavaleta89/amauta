'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { BLOQUES_ESTADISTICAS } from '@/lib/estadisticas/bloques'
import type { BloqueEstadisticas } from '@/types'

/**
 * Clave de `localStorage`. Sigue la convención `amauta:<qué>:<sección>` de las que ya usa
 * `useViewMode` (`amauta:view:notas`, `amauta:view:difusion`).
 */
const CLAVE = 'amauta:bloques:estadisticas'

// Mismo patrón que `use-view-mode.ts`: `localStorage` no dispara 'storage' en la pestaña
// que escribe, así que al guardar se avisa a mano a los suscriptores de esta pestaña.
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(callback: () => void) {
  listeners.add(callback)
  window.addEventListener('storage', callback) // sincroniza entre pestañas
  return () => {
    listeners.delete(callback)
    window.removeEventListener('storage', callback)
  }
}

/**
 * ⚠ `getSnapshot` devuelve el STRING CRUDO de `localStorage`, no la lista parseada.
 * `useSyncExternalStore` compara snapshots con `Object.is`: un array nuevo en cada llamada
 * sería "otro valor" cada vez y React entraría en bucle. Un string es estable.
 */
function leerCrudo(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null // localStorage no disponible: todo visible
  }
}

/** En el servidor y en la hidratación, todo visible. */
function leerCrudoServidor(): string | null {
  return null
}

/**
 * Lista de ocultos, en el orden canónico de los bloques y sin repetidos. Ids desconocidos
 * (de una versión vieja, o escritos a mano) y JSON inválido se descartan sin error.
 */
function parsearOcultos(crudo: string | null): BloqueEstadisticas[] {
  if (!crudo) return []
  try {
    const valor: unknown = JSON.parse(crudo)
    if (!Array.isArray(valor)) return []
    return BLOQUES_ESTADISTICAS.filter((id) => valor.includes(id))
  } catch {
    return []
  }
}

function guardar(ocultos: BloqueEstadisticas[]) {
  try {
    if (ocultos.length === 0) localStorage.removeItem(CLAVE)
    else localStorage.setItem(CLAVE, JSON.stringify(ocultos))
  } catch {
    // ignorar: la preferencia simplemente no persiste
  }
  notify()
}

/**
 * Qué bloques de /estadisticas están ocultos, recordado por navegador en `localStorage`.
 *
 * ⚠ Se guardan los OCULTOS y no los visibles: un bloque que se agregue más adelante nace
 * visible para todos, sin migrar la preferencia de nadie.
 *
 * En el servidor y en la hidratación devuelve "todo visible", así que un bloque oculto se
 * ve un instante al recargar la página hasta que el cliente lee la preferencia. Es un
 * destello aceptado: evitarlo exigiría guardar la preferencia en una cookie.
 */
export function useBloquesEstadisticas() {
  const crudo = useSyncExternalStore(subscribe, leerCrudo, leerCrudoServidor)
  const ocultos = useMemo(() => parsearOcultos(crudo), [crudo])

  const estaVisible = useCallback((id: BloqueEstadisticas) => !ocultos.includes(id), [ocultos])

  const cambiarVisible = useCallback((id: BloqueEstadisticas, visible: boolean) => {
    // Se parte de lo guardado AHORA, no del render: dos cambios seguidos sin re-render en
    // el medio no se pisan.
    const actuales = parsearOcultos(leerCrudo())
    const siguientes = visible ? actuales.filter((x) => x !== id) : [...actuales, id]
    guardar(BLOQUES_ESTADISTICAS.filter((b) => siguientes.includes(b)))
  }, [])

  const mostrarTodo = useCallback(() => guardar([]), [])

  return { ocultos, estaVisible, cambiarVisible, mostrarTodo }
}
