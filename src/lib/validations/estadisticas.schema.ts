import { z } from 'zod'
import type { EstadisticasConsultorio } from '@/types'

/**
 * Schema de la respuesta de la RPC `estadisticas_consultorio` (migración 049).
 *
 * El proyecto no tiene tipos generados de la base: el `data` de `supabase.rpc()` llega
 * como `any`. Este schema es lo que convierte esa aserción en una comprobación real —
 * se aplica en el SERVIDOR, sobre el resultado de la RPC, antes de pasarlo a la pantalla.
 *
 * ⚠ La anotación `z.ZodType<EstadisticasConsultorio>` ata el schema al tipo de
 * `types/estadisticas.ts`: si uno cambia y el otro no, deja de compilar.
 */
const entero = z.number().int().nonnegative()

const estadoSchema = z.enum([
  'pendiente',
  'confirmado',
  'presente',
  'ausente',
  'cancelado',
  'reprogramado',
  'pendiente_confirmar',
])

export const estadisticasConsultorioSchema: z.ZodType<EstadisticasConsultorio> = z.object({
  desde: z.string().nullable(),
  hasta: z.string(),
  granularidad: z.enum(['dia', 'semana', 'mes']),
  turnos: z.object({
    total: entero,
    por_estado: z.array(
      z.object({
        estado: estadoSchema,
        pasado: z.boolean(),
        cantidad: entero,
      })
    ),
    reprogramados: entero,
  }),
  consultas: z.object({
    total: entero,
  }),
  pacientes: z.object({
    atendidos: entero,
    nuevos: entero,
    recurrentes: entero,
    una_vez: entero,
    mas_de_una: entero,
  }),
  serie: z.array(
    z.object({
      desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      turnos: entero,
      consultas: entero,
    })
  ),
})
