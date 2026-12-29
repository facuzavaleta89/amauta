import { z } from 'zod'
import { crearImporteSchema } from './importe.schema'

/** Largo máximo del nombre de un servicio. Va atado al CHECK de la migración 052. */
export const SERVICIO_NOMBRE_MAX = 120

/**
 * El precio de un servicio, tipeado como texto → número, con los mismos límites
 * que la columna `numeric(12,2) CHECK (precio >= 0)`: admite cero.
 *
 * Sale de la fábrica compartida de importes (`importe.schema.ts`), la misma que
 * usa el cobro. Los mensajes son los de siempre ("Ingresá un precio.", "El precio
 * no puede ser negativo.", …): se comprobó que la salida no cambió al pasar a la
 * fábrica.
 */
export const importeSchema = crearImporteSchema({
  nombre: 'El precio',
  mensajeVacio: 'Ingresá un precio.',
  minimo: 'cero',
})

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
