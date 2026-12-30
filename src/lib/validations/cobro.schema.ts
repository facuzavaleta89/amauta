import { z } from 'zod'
import { MENSAJE_FINANZAS } from '@/lib/finanzas/errores'
import { FINANCIADOR } from '@/lib/finanzas/financiador'
import { MEDIOS_PAGO, esMedioPago } from '@/lib/finanzas/medios-pago'
import { FECHA_MINIMA_PERSONALIZADO, esDiaValido } from '@/lib/utils/dias-calendario'
import { hoyAR } from '@/lib/utils/format-date'
import { crearImporteOpcionalSchema, crearImporteSchema } from './importe.schema'
import { uuidSchema } from './shared'
import type { CargoFormInput, ModoPago } from '@/types'

// ============================================================================
// cobro.schema.ts — Validación de la atención (formulario de cobro), del pago
// de una atención pendiente y del motivo de anulación.
// ----------------------------------------------------------------------------
// ⚠ La base vuelve a validar TODO (`registrar_cargo` y `registrar_pago`,
// migración 055) y es la que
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
 * piso de fechas de la app (el mismo `c_fecha_minima` de `registrar_cargo`).
 * Lo usan el schema y la página de la caja para validar `?fecha=`.
 *
 * Strings "YYYY-MM-DD": la comparación lexicográfica es cronológica.
 */
export function esDiaDeCajaValido(dia: string, hoy: string): boolean {
  return esDiaValido(dia) && dia >= FECHA_MINIMA_PERSONALIZADO && dia <= hoy
}

/**
 * Lo que le corresponde pagar al paciente por la atención. Admite cero: con
 * obra social puede no pagar nada. Que sin obra social no pueda ser cero lo
 * dice `problemasCargo`, porque depende de otro campo.
 */
export const importeCorrespondeSchema = crearImporteSchema({
  nombre: 'Lo que le corresponde pagar',
  mensajeVacio: 'Ingresá lo que le corresponde pagar.',
  minimo: 'cero',
})

/** Lo que paga ahora (de una atención nueva o de una pendiente): mayor que cero. */
export const importePagaAhoraSchema = crearImporteSchema({
  nombre: 'Lo que paga ahora',
  mensajeVacio: 'Ingresá lo que paga ahora.',
  minimo: 'positivo',
})

/** Lo mismo, pero vacío es `null`: en la atención solo cuenta con "Una parte". */
const importePagaAhoraOpcionalSchema = crearImporteOpcionalSchema({
  nombre: 'Lo que paga ahora',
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
 * ¿El paciente paga algo ahora? No, si le corresponde cero (lo cubre la obra
 * social) o si eligió "Nada". Con el importe todavía sin leer (`null`), se
 * supone que sí: el medio de pago se sigue mostrando.
 */
export function pagaAlgoAhora(importePaciente: number | null, modo: ModoPago): boolean {
  return importePaciente !== 0 && modo !== 'nada'
}

/** Los campos de la atención ya leídos (los importes, como número o `null`). */
export interface LecturaCargo {
  servicio_id: string | null
  concepto: string
  importe_paciente: number | null
  modo_pago: ModoPago
  importe_pagado: number | null
  con_financiador: boolean
  importe_financiador: number | null
  medio_pago: string
}

/**
 * Las reglas de la atención que cruzan campos. Las usan el schema (en el
 * servidor) y el formulario, que las corre aparte para mostrar cada error junto
 * a su campo aunque otro campo todavía no sea válido.
 */
export function problemasCargo(l: LecturaCargo): { campo: keyof CargoFormInput; mensaje: string }[] {
  const problemas: { campo: keyof CargoFormInput; mensaje: string }[] = []

  if (l.servicio_id === null && (l.concepto.length < 1 || l.concepto.length > CONCEPTO_MAX)) {
    problemas.push({ campo: 'concepto', mensaje: MENSAJE_FINANZAS['finanzas.concepto_invalido'] })
  }
  if (l.importe_paciente === 0 && !l.con_financiador) {
    problemas.push({
      campo: 'importe_paciente',
      mensaje: 'Lo que le corresponde pagar tiene que ser mayor que cero.',
    })
  }
  if (!l.con_financiador && l.importe_financiador !== null && l.importe_financiador !== 0) {
    problemas.push({
      campo: 'importe_financiador',
      mensaje: MENSAJE_FINANZAS['finanzas.importe_financiador_sin_obra_social'],
    })
  }

  const pagaAlgo = pagaAlgoAhora(l.importe_paciente, l.modo_pago)
  if (pagaAlgo && l.modo_pago === 'parte') {
    if (l.importe_pagado === null) {
      problemas.push({ campo: 'importe_pagado', mensaje: 'Ingresá lo que paga ahora.' })
    } else if (l.importe_paciente !== null && l.importe_pagado > l.importe_paciente) {
      // Comparar dos importes no es aritmética: leídos de texto con dos decimales
      // como máximo, el orden de los `number` es el de los decimales.
      problemas.push({ campo: 'importe_pagado', mensaje: MENSAJE_FINANZAS['finanzas.pago_invalido'] })
    }
  }
  if (pagaAlgo && !esMedioPago(l.medio_pago)) {
    problemas.push({ campo: 'medio_pago', mensaje: MENSAJE_FINANZAS['finanzas.medio_pago_invalido'] })
  }
  return problemas
}

/**
 * Una atención, tal como la manda el formulario (`CargoFormInput`) → los datos
 * para `registrar_cargo`. Las reglas que cruzan campos están en `problemasCargo`.
 *
 * El concepto cuenta solo sin servicio (la base usa el nombre del servicio). Lo
 * que paga ahora cuenta solo con "Una parte"; el medio de pago, solo si paga algo.
 */
export const cargoSchema = z
  .object({
    paciente_id: uuidSchema,
    servicio_id: uuidSchema.nullable(),
    concepto: z
      .string()
      .nullish()
      .transform((t) => (t ?? '').trim()),
    importe_paciente: importeCorrespondeSchema,
    modo_pago: z.enum(['todo', 'parte', 'nada']),
    // Se lee solo con "Una parte": con otro modo, lo que haya quedado tipeado no cuenta.
    importe_pagado: z.string().nullish(),
    con_financiador: z.boolean(),
    importe_financiador: importeFinanciadorSchema,
    medio_pago: z
      .string()
      .nullish()
      .transform((t) => (t ?? '').trim()),
    fecha: fechaSchema,
    turno_id: uuidSchema.nullable(),
    nro_comprobante: textoOpcional(
      COMPROBANTE_MAX,
      `El número de comprobante admite ${COMPROBANTE_MAX} caracteres como máximo.`
    ),
    notas: textoOpcional(NOTAS_MAX, `La nota admite ${NOTAS_MAX} caracteres como máximo.`),
  })
  .transform((c, ctx) => {
    let importePagado: number | null = null
    if (c.modo_pago === 'parte' && c.importe_paciente !== 0) {
      const lectura = importePagaAhoraOpcionalSchema.safeParse(c.importe_pagado)
      if (!lectura.success) {
        ctx.addIssue({ code: 'custom', path: ['importe_pagado'], message: lectura.error.issues[0].message })
        return z.NEVER
      }
      importePagado = lectura.data
    }
    const problemas = problemasCargo({ ...c, importe_pagado: importePagado })
    for (const p of problemas) ctx.addIssue({ code: 'custom', path: [p.campo], message: p.mensaje })
    if (problemas.length > 0) return z.NEVER
    return { ...c, importe_pagado: importePagado }
  })

export type CargoFormData = z.output<typeof cargoSchema>

/**
 * Un pago de una atención pendiente (`PagoFormInput`) → los datos para
 * `registrar_pago`. Que no supere el saldo ni sea anterior a la atención lo
 * chequea el formulario, que conoce la atención, y lo decide la base.
 */
export const pagoSchema = z.object({
  cargo_id: uuidSchema,
  paciente_id: uuidSchema,
  importe: importePagaAhoraSchema,
  medio_pago: z.enum(MEDIOS_PAGO, { error: MENSAJE_FINANZAS['finanzas.medio_pago_invalido'] }),
  fecha: fechaSchema,
})

export type PagoFormData = z.output<typeof pagoSchema>

/** Motivo de anulación: obligatorio, de 3 a 300 caracteres sin contar los bordes. */
export const motivoAnulacionSchema = z
  .string({ error: MENSAJE_FINANZAS['finanzas.motivo_invalido'] })
  .trim()
  .min(MOTIVO_MIN, MENSAJE_FINANZAS['finanzas.motivo_invalido'])
  .max(MOTIVO_MAX, MENSAJE_FINANZAS['finanzas.motivo_invalido'])
