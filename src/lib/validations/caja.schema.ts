import { z } from 'zod'
import type { CajaDelDia } from '@/types'

/**
 * Schema de la respuesta de la RPC `caja_del_dia` (migraciones 053 y 055).
 *
 * El proyecto no tiene tipos generados de la base: el `data` de `supabase.rpc()`
 * llega como `any`. Este schema convierte esa aserción en una comprobación real,
 * en el SERVIDOR, antes de pasar la caja a la pantalla (mismo criterio que
 * Estadísticas, nota técnica 46). Si la forma no coincide, la página muestra un
 * aviso en vez de romperse.
 *
 * Los importes son `numeric` dentro de un `jsonb`, que llega como número JSON.
 * Las claves sueltas que la 055 conserva en cada movimiento por compatibilidad
 * (`concepto`, `turno_id`…) no se declaran: `z.object` las descarta, y la
 * pantalla usa `atenciones`.
 *
 * ⚠ La anotación `z.ZodType<CajaDelDia>` ata el schema al tipo de
 * `types/finanzas.ts`: si uno cambia y el otro no, deja de compilar.
 */
const entero = z.number().int().nonnegative()
const importe = z.number().nonnegative()

export const cajaDelDiaSchema: z.ZodType<CajaDelDia> = z.object({
  fecha: z.string(),
  total: importe,
  cantidad: entero,
  por_medio: z.array(
    z.object({
      medio_pago: z.string(),
      total: importe,
      cantidad: entero,
    })
  ),
  movimientos: z.array(
    z.object({
      cobro_id: z.string(),
      registrado_at: z.string(),
      paciente_id: z.string(),
      paciente_nombre: z.string().nullable(),
      medio_pago: z.string(),
      importe,
      estado: z.enum(['vigente', 'anulado']),
      anulado_motivo: z.string().nullable(),
      registrado_por: z.string(),
      registrado_por_nombre: z.string().nullable(),
      atenciones: z.array(
        z.object({
          cargo_id: z.string(),
          fecha: z.string(),
          concepto: z.string(),
          importe,
          inicial: z.boolean(),
          importe_financiador: importe,
          financiador_nombre: z.string().nullable(),
          turno_id: z.string().nullable(),
          nro_comprobante: z.string().nullable(),
          notas: z.string().nullable(),
        })
      ),
      anula_atencion: z.boolean(),
    })
  ),
  sin_cobrar: z.array(
    z.object({
      cargo_id: z.string(),
      paciente_id: z.string(),
      paciente_nombre: z.string().nullable(),
      concepto: z.string(),
      importe_paciente: importe,
      pagado: importe,
      saldo: importe,
      turno_id: z.string().nullable(),
    })
  ),
  sin_cobrar_total: importe,
})
