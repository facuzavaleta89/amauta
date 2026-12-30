import { z } from 'zod'
import type { CuentaPaciente, EstadoCobroTurno } from '@/types'

/**
 * Schemas de lo que devuelven `cuenta_paciente` y `estado_cobro_turno`
 * (migración 055). Mismo criterio que `caja.schema.ts`: el `data` de la RPC llega
 * como `any`, y se comprueba su forma en el SERVIDOR antes de usarlo. Las
 * anotaciones atan cada schema a su tipo de `types/finanzas.ts`.
 */
const entero = z.number().int().nonnegative()
const importe = z.number().nonnegative()
const estadoCobro = z.enum(['vigente', 'anulado'])

export const cuentaPacienteSchema: z.ZodType<CuentaPaciente> = z.object({
  paciente_id: z.string(),
  alcance: z.enum(['completo', 'pendiente']),
  saldo: importe,
  pendientes: entero,
  atenciones: z.array(
    z.object({
      cargo_id: z.string(),
      fecha: z.string(),
      concepto: z.string(),
      importe_paciente: importe,
      pagado: importe,
      saldo: importe,
      importe_financiador: importe,
      financiador_nombre: z.string().nullable(),
      turno_id: z.string().nullable(),
      nro_comprobante: z.string().nullable(),
      notas: z.string().nullable(),
      estado: z.enum(['pendiente', 'parcial', 'pagada', 'cubierta', 'anulada']),
      anulado_motivo: z.string().nullable(),
      creado_por: z.string(),
      creado_at: z.string(),
      pagos: z.array(
        z.object({
          cobro_id: z.string(),
          fecha: z.string(),
          importe,
          medio_pago: z.string(),
          estado: estadoCobro,
          anulado_motivo: z.string().nullable(),
          inicial: z.boolean(),
          registrado_por: z.string(),
          registrado_at: z.string(),
        })
      ),
    })
  ),
})

/**
 * Solo el saldo y la cantidad de atenciones que deben: el aviso de deuda del
 * formulario de cobro. Se escribe aparte en vez de derivarlo del de arriba (que
 * está anotado como `ZodType` y no ofrece `.pick`).
 */
export const resumenCuentaSchema = z.object({
  saldo: importe,
  pendientes: entero,
})

/** `estado_cobro_turno` devuelve `null` a quien no puede saberlo. */
export const estadoCobroTurnoSchema: z.ZodType<EstadoCobroTurno | null> = z
  .object({
    estado: z.enum(['sin_registrar', 'pendiente', 'pagado', 'cubierto']),
    cargo_id: z.string().nullable(),
    importe_paciente: importe.nullable(),
    saldo: importe.nullable(),
  })
  .nullable()
