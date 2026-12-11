import type { TurnoEstado } from '@/types/turno'

/**
 * Criterio ÚNICO de qué estados de turno OCUPAN la franja horaria.
 *
 * ⚠ **Módulo NEUTRO a propósito: sin imports de servidor ni de íconos.** Lo importan el
 * helper de solapamiento del servidor (`lib/agenda/solapamiento.ts`), el PATCH del turnero
 * y la fuente de estados de pantalla (`constants/turno-estados.ts`, que deriva `apagado`
 * como el negado de esto). Sumarle un import de `@/lib/supabase/*` o de `lucide-react`
 * arrastraría esa dependencia al otro lado.
 *
 * ⚠ **Es un `Record<TurnoEstado, boolean>` EXHAUSTIVO, no un array suelto.** Si se suma
 * un valor al ENUM `turno_estado` y a `TurnoEstado`, este objeto **deja de compilar**
 * hasta que alguien decida explícitamente si ocupa o no.
 *
 * El criterio (decisión de producto, 2026-08-10):
 *  - **Ocupan:** `pendiente`, `confirmado`, `presente`, `pendiente_confirmar`.
 *  - **No ocupan:** `cancelado` (se dio de baja), `ausente` (no-show: el horario ya pasó
 *    y quedó libre) y `reprogramado` (el turno vivo es el otro).
 */
export const OCUPA_LA_FRANJA: Record<TurnoEstado, boolean> = {
  pendiente:           true,
  confirmado:          true,
  presente:            true,
  pendiente_confirmar: true,
  cancelado:           false,
  ausente:             false,
  reprogramado:        false,
}

/**
 * ¿Este estado ocupa la franja?
 *
 * `=== true` y no el valor a secas: un string que no sea un `TurnoEstado` (las filas de
 * supabase-js llegan sin tipar) da `undefined` en el lookup y acá resulta `false`. Es el
 * mismo default que la lista de INCLUSIÓN de `solapamiento.ts`: lo no clasificado no
 * ocupa.
 */
export function estadoOcupaFranja(estado: TurnoEstado): boolean {
  return OCUPA_LA_FRANJA[estado] === true
}
