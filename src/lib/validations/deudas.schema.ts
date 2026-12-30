import { z } from 'zod'
import type { DeudasConsultorio } from '@/types'

/**
 * Schema de lo que devuelve `deudas_consultorio()` (migración 055). Mismo
 * criterio que `caja.schema.ts`: se comprueba la forma en el SERVIDOR, y la
 * anotación ata el schema al tipo.
 */
const entero = z.number().int().nonnegative()
const importe = z.number().nonnegative()

export const deudasConsultorioSchema: z.ZodType<DeudasConsultorio> = z.object({
  total: importe,
  cantidad: entero,
  pacientes: z.array(
    z.object({
      paciente_id: z.string(),
      paciente_nombre: z.string().nullable(),
      atenciones: entero,
      desde: z.string(),
      saldo: importe,
    })
  ),
})
