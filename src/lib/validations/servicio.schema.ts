import { z } from 'zod'
import {
  IMPORTE_MAXIMO,
  formatMoneda,
  parseImporte,
  tieneDecimalesValidos,
} from '@/lib/finanzas/moneda'

/** Largo máximo del nombre de un servicio. Va atado al CHECK de la migración 052. */
export const SERVICIO_NOMBRE_MAX = 120

/**
 * Un importe tipeado como texto → número, con los mismos límites que la columna
 * `numeric(12,2) CHECK (precio >= 0)`.
 *
 * Neutro: lo usa la acción de servidor y lo puede usar el formulario para
 * avisar antes de enviar. `parseImporte` ya rechaza signo y más de 2 decimales;
 * el `refine` de decimales queda como red por si la entrada fuera un número.
 */
export const importeSchema = z
  .string({ error: 'Ingresá un precio.' })
  .transform((texto, ctx) => {
    if (texto.trim() === '') {
      ctx.addIssue({ code: 'custom', message: 'Ingresá un precio.' })
      return z.NEVER
    }
    const valor = parseImporte(texto)
    if (valor === null && texto.trim().startsWith('-')) {
      ctx.addIssue({ code: 'custom', message: 'El precio no puede ser negativo.' })
      return z.NEVER
    }
    if (valor === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'El precio no es un importe válido. Ejemplos: 40000, 40.000 o 40.000,50.',
      })
      return z.NEVER
    }
    return valor
  })
  .pipe(
    z
      .number()
      .min(0, 'El precio no puede ser negativo.')
      .max(IMPORTE_MAXIMO, `El precio no puede superar ${formatMoneda(IMPORTE_MAXIMO)}.`)
      .refine(tieneDecimalesValidos, 'El precio admite dos decimales como máximo.')
  )

/**
 * Alta o edición de un servicio. El nombre se recorta: la base compara
 * nombres sin distinguir mayúsculas ni espacios de los bordes, y guardar los
 * espacios solo produciría nombres que se ven iguales y la base trata como uno.
 */
export const servicioSchema = z.object({
  nombre: z
    .string({ error: 'Ingresá un nombre.' })
    .trim()
    .min(1, 'Ingresá un nombre.')
    .max(SERVICIO_NOMBRE_MAX, `El nombre admite ${SERVICIO_NOMBRE_MAX} caracteres como máximo.`),
  precio: importeSchema,
})

export type ServicioFormData = z.output<typeof servicioSchema>
