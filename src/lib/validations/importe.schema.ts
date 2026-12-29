import { z } from 'zod'
import {
  IMPORTE_MAXIMO,
  formatMoneda,
  parseImporte,
  tieneDecimalesValidos,
} from '@/lib/finanzas/moneda'

// ============================================================================
// importe.schema.ts — Fábrica de schemas para un importe TIPEADO como texto.
// ----------------------------------------------------------------------------
// Un solo criterio para leer importes (el de `parseImporte`) y un solo juego de
// mensajes, con la PALABRA y el MÍNIMO como parámetros: el precio de un
// servicio admite cero; lo que paga un paciente en un cobro, no.
//
// Neutro: lo usan las acciones de servidor y los formularios, que lo corren para
// avisar antes de enviar. Manda el del servidor, y después la base, que vuelve a
// validar todo.
//
// `parseImporte` ya rechaza el signo y más de dos decimales; el `refine` de
// decimales queda como red.
// ============================================================================

export interface OpcionesImporte {
  /**
   * Cómo se nombra el importe al principio de una frase, con su artículo:
   * "El precio", "El importe". Arma todos los mensajes.
   */
  nombre: string
  /** `'cero'`: admite 0. `'positivo'`: tiene que ser mayor que cero. */
  minimo: 'cero' | 'positivo'
}

export interface OpcionesImporteObligatorio extends OpcionesImporte {
  /** Mensaje con el campo vacío: "Ingresá un precio." */
  mensajeVacio: string
}

/** Texto (no vacío) → número, o un issue con el motivo. */
function interpretar(texto: string, ctx: z.RefinementCtx, op: OpcionesImporte): number {
  const valor = parseImporte(texto)
  if (valor === null && texto.trim().startsWith('-')) {
    ctx.addIssue({ code: 'custom', message: `${op.nombre} no puede ser negativo.` })
    return z.NEVER
  }
  if (valor === null) {
    ctx.addIssue({
      code: 'custom',
      message: `${op.nombre} no es un importe válido. Ejemplos: 40000, 40.000 o 40.000,50.`,
    })
    return z.NEVER
  }
  return valor
}

/** Los límites del número ya leído: los de la columna `numeric(12,2)`. */
function limites(op: OpcionesImporte) {
  const base =
    op.minimo === 'positivo'
      ? z.number().gt(0, `${op.nombre} tiene que ser mayor que cero.`)
      : z.number().min(0, `${op.nombre} no puede ser negativo.`)
  return base
    .max(IMPORTE_MAXIMO, `${op.nombre} no puede superar ${formatMoneda(IMPORTE_MAXIMO)}.`)
    .refine(tieneDecimalesValidos, `${op.nombre} admite dos decimales como máximo.`)
}

/** Importe obligatorio: texto → número. */
export function crearImporteSchema(op: OpcionesImporteObligatorio) {
  return z
    .string({ error: op.mensajeVacio })
    .transform((texto, ctx) => {
      if (texto.trim() === '') {
        ctx.addIssue({ code: 'custom', message: op.mensajeVacio })
        return z.NEVER
      }
      return interpretar(texto, ctx, op)
    })
    .pipe(limites(op))
}

/**
 * Importe opcional: vacío (o sin enviar) es `null`, "no se sabe"; si viene,
 * las mismas reglas que el obligatorio.
 */
export function crearImporteOpcionalSchema(op: OpcionesImporte) {
  return z
    .string()
    .nullish()
    .transform((texto, ctx) => {
      if (texto == null || texto.trim() === '') return null
      return interpretar(texto, ctx, op)
    })
    .pipe(limites(op).nullable())
}
