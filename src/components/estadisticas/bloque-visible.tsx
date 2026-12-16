'use client'

import { Card, CardContent } from '@/components/ui/card'
import { useBloquesEstadisticas } from '@/hooks/use-bloques-estadisticas'
import { BLOQUES_ESTADISTICAS } from '@/lib/estadisticas/bloques'
import type { BloqueEstadisticas } from '@/types'

/**
 * Muestra `children` solo si el bloque está visible según "Personalizar".
 *
 * El contenido sigue siendo Server Component: entra como `children` ya renderizado, y este
 * envoltorio solo decide si lo monta. No cambia la carga de datos (una sola RPC).
 *
 * ⚠ No agrega ningún elemento propio: devuelve `children` tal cual o `null`. La grilla de
 * los dos bloques de abajo depende de eso (`only:` y `empty:` miran sus hijos directos).
 */
export function BloqueVisible({ id, children }: { id: BloqueEstadisticas; children: React.ReactNode }) {
  const { estaVisible } = useBloquesEstadisticas()
  return estaVisible(id) ? children : null
}

/** Card de aviso cuando el médico ocultó los cuatro bloques. */
export function SinBloquesVisibles() {
  const { ocultos } = useBloquesEstadisticas()
  if (ocultos.length < BLOQUES_ESTADISTICAS.length) return null
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">
        No hay bloques visibles. Activá alguno desde Personalizar.
      </CardContent>
    </Card>
  )
}
