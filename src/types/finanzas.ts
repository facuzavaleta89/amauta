// ============================================================
// finanzas.ts
// Tipos de la sección Finanzas (gestión del consultorio, no
// contabilidad formal). Migración 052.
// ============================================================

/**
 * Un servicio que cobra el profesional, con su precio (tabla `servicios`).
 *
 * Los define cada profesional: la tabla no sabe de especialidades. El precio
 * viene de un `numeric(12,2)`, que PostgREST entrega como número JSON; la
 * moneda NO está en la fila, es un dato de la app (`lib/finanzas/moneda.ts`).
 *
 * ⚠ No se hace aritmética con `precio` en JavaScript: las sumas, cuando
 * lleguen los cobros, van en la base.
 */
export interface Servicio {
  id: string
  medico_id: string
  nombre: string
  precio: number
  activo: boolean
  created_at: string
  updated_at: string
}

/**
 * Lo que manda el formulario de servicio. El precio viaja como TEXTO tal como
 * lo tipeó el usuario: lo interpreta `parseImporte` en el servidor, con la
 * misma función que usa el cliente para avisar antes de enviar.
 */
export interface ServicioFormInput {
  nombre: string
  precio: string
}
