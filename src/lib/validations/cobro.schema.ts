import { z } from 'zod'
import { MENSAJE_FINANZAS } from '@/lib/finanzas/errores'
import { FINANCIADOR } from '@/lib/finanzas/financiador'
import { MEDIOS_PAGO } from '@/lib/finanzas/medios-pago'
import { FECHA_MINIMA_PERSONALIZADO, esDiaValido } from '@/lib/utils/dias-calendario'
import { hoyAR } from '@/lib/utils/format-date'
import { crearImporteOpcionalSchema, crearImporteSchema } from './importe.schema'
import { uuidSchema } from './shared'

// ============================================================================
// cobro.schema.ts — Validación del formulario de cobro y de la anulación.
// ----------------------------------------------------------------------------
// ⚠ La base vuelve a validar TODO (`registrar_cobro`, migración 053) y es la que
// decide. Este schema existe para dar mensajes claros junto a cada campo antes
// de enviar, y para que la acción de servidor no llame a la base con basura.
// Los límites copian los CHECK de `cargos` y `cobros`.
//
// Los textos que coinciden con una clave de error de la base salen de
// `MENSAJE_FINANZAS`, para que el mensaje sea el mismo lo detecte quien lo detecte.
// ============================================================================

/** Largo máximo del concepto libre (CHECK de `cargos.concepto`). */
export const CONCEPTO_MAX = 120
/** Largo máximo del número de comprobante (CHECK de `cargos.nro_comprobante`). */
export const COMPROBANTE_MAX = 40
/** Largo máximo de la nota (CHECK de `cargos.notas`). */
export const NOTAS_MAX = 500
/** Largo del motivo de anulación (CHECK de `cobros_anulacion_coherente`). */
export const MOTIVO_MIN = 3
export const MOTIVO_MAX = 300

/**
 * ¿`dia` es un día válido para un cobro? Un día real, no futuro y no anterior al
 * piso de fechas de la app (el mismo `c_fecha_minima` de `registrar_cobro`).
 * Lo usan el schema y la página de la caja para validar `?fecha=`.
 *
 * Strings "YYYY-MM-DD": la comparación lexicográfica es cronológica.
 */
export function esDiaDeCajaValido(dia: string, hoy: string): boolean {
  return esDiaValido(dia) && dia >= FECHA_MINIMA_PERSONALIZADO && dia <= hoy
}

/** Lo que paga el paciente: obligatorio y mayor que cero. Es lo que entra a la caja. */
export const importePacienteSchema = crearImporteSchema({
  nombre: 'Lo que paga el paciente',
  mensajeVacio: 'Ingresá lo que paga el paciente.',
  minimo: 'positivo',
})

/** Lo que cubre el financiador: vacío es "no se sabe" (`null`); si viene, cero o más. */
export const importeFinanciadorSchema = crearImporteOpcionalSchema({
  nombre: `Lo que cubre la ${FINANCIADOR.nombre}`,
  minimo: 'cero',
})

/** Texto opcional: se recorta, y vacío es `null` (nunca `''`, ver CLAUDE.md). */
function textoOpcional(max: number, mensaje: string) {
  return z
    .string()
    .nullish()
    .transform((t) => (t ?? '').trim() || null)
    .pipe(z.string().max(max, mensaje).nullable())
}

const fechaSchema = z
  .string()
  .nullish()
  .transform((t) => (t ?? '').trim() || null)
  .superRefine((dia, ctx) => {
    if (dia === null) return
    if (!esDiaValido(dia) || dia < FECHA_MINIMA_PERSONALIZADO) {
      ctx.addIssue({ code: 'custom', message: 'La fecha no es válida.' })
    } else if (dia > hoyAR()) {
      ctx.addIssue({ code: 'custom', message: MENSAJE_FINANZAS['finanzas.fecha_invalida'] })
    }
  })

/**
 * Un cobro, tal como lo manda el formulario (`CobroFormInput`) → los datos para
 * `registrar_cobro`.
 *
 * El concepto es obligatorio solo sin servicio; con servicio se ignora (la base
 * usa el nombre del servicio). Lo que cubre el financiador solo puede venir
 * "con obra social" (o como se llame el financiador en la pantalla).
 */
export const cobroSchema = z
  .object({
    paciente_id: uuidSchema,
    servicio_id: uuidSchema.nullable(),
    concepto: z
      .string()
      .nullish()
      .transform((t) => (t ?? '').trim()),
    importe_paciente: importePacienteSchema,
    con_financiador: z.boolean(),
    importe_financiador: importeFinanciadorSchema,
    medio_pago: z.enum(MEDIOS_PAGO, { error: MENSAJE_FINANZAS['finanzas.medio_pago_invalido'] }),
    fecha: fechaSchema,
    turno_id: uuidSchema.nullable(),
    nro_comprobante: textoOpcional(
      COMPROBANTE_MAX,
      `El número de comprobante admite ${COMPROBANTE_MAX} caracteres como máximo.`
    ),
    notas: textoOpcional(NOTAS_MAX, `La nota admite ${NOTAS_MAX} caracteres como máximo.`),
  })
  .superRefine((cobro, ctx) => {
    if (
      cobro.servicio_id === null &&
      (cobro.concepto.length < 1 || cobro.concepto.length > CONCEPTO_MAX)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['concepto'],
        message: MENSAJE_FINANZAS['finanzas.concepto_invalido'],
      })
    }
    if (!cobro.con_financiador && cobro.importe_financiador !== null && cobro.importe_financiador !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['importe_financiador'],
        message: MENSAJE_FINANZAS['finanzas.importe_financiador_sin_obra_social'],
      })
    }
  })

export type CobroFormData = z.output<typeof cobroSchema>

/** Motivo de anulación: obligatorio, de 3 a 300 caracteres sin contar los bordes. */
export const motivoAnulacionSchema = z
  .string({ error: MENSAJE_FINANZAS['finanzas.motivo_invalido'] })
  .trim()
  .min(MOTIVO_MIN, MENSAJE_FINANZAS['finanzas.motivo_invalido'])
  .max(MOTIVO_MAX, MENSAJE_FINANZAS['finanzas.motivo_invalido'])
