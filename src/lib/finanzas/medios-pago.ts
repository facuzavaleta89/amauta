// ============================================================================
// medios-pago.ts — Los medios de pago que ofrece la app, como DATO.
// ----------------------------------------------------------------------------
// Módulo NEUTRO y PURO: lo usan el formulario de cobro, su schema de Zod y la
// caja. Nadie fuera de este archivo escribe estos textos.
//
// Se guarda en `cobros.medio_pago` EL MISMO TEXTO que se muestra: la columna es
// texto libre (migración 053, hasta 40 caracteres) y lo que entró queda copiado
// en el cobro. Por eso cambiar un texto de acá no cambia los cobros ya
// registrados: la caja muestra lo que se guardó en su momento.
//
// ⚠ Es una lista y no una regla fija (regla de negocio 18): cuando los medios de
// pago sean de cada profesional, cambia de dónde sale la lista, no quienes la usan.
// ============================================================================

/** Los medios de pago, en el orden en que se ofrecen. */
export const MEDIOS_PAGO = [
  'Efectivo',
  'Transferencia',
  'Débito',
  'Crédito',
  'Mercado Pago',
  'Otro',
] as const

export type MedioPago = (typeof MEDIOS_PAGO)[number]

/** ¿El texto es uno de los medios de pago de la lista? */
export function esMedioPago(valor: string): valor is MedioPago {
  return (MEDIOS_PAGO as readonly string[]).includes(valor)
}
