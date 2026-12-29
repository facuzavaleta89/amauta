// ============================================================
// finanzas.ts
// Tipos de la sección Finanzas (gestión del consultorio, no
// contabilidad formal). Migraciones 052 (servicios) y 053 (cobros).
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

// ── Cobros y caja (migración 053) ───────────────────────────────────────────
// En el código, el tercero que cubre una parte de una atención (obra social,
// prepaga, mutual) se llama "financiador". "Obra social" es solo el texto que
// ve el usuario (`lib/finanzas/financiador.ts`).

/** Estado de un cobro: no se borra ni se edita, se anula. */
export type EstadoCobro = 'vigente' | 'anulado'

/** Total de un medio de pago en `caja_del_dia().por_medio`. Sumado en la base. */
export interface TotalPorMedio {
  /** El texto guardado en el cobro (no se restringe a la lista actual de medios). */
  medio_pago: string
  total: number
  cantidad: number
}

/**
 * Un cobro del día, como lo devuelve `caja_del_dia().movimientos`.
 *
 * ⚠ Es la forma del `jsonb` de la función, no una fila de tabla: junta el cobro,
 * su cargo, el nombre del paciente y el de quien lo registró. Se valida con
 * `cajaDelDiaSchema` antes de usarlo.
 */
export interface MovimientoCaja {
  cobro_id: string
  /** Instante en que se registró (`cobros.created_at`); puede ser otro día que el de la caja. */
  registrado_at: string
  paciente_id: string
  /** `null` si quien mira no tiene permiso para ver pacientes. */
  paciente_nombre: string | null
  concepto: string
  medio_pago: string
  /** Lo que pagó el paciente: lo que entró a la caja. */
  importe: number
  /** Lo que cubre el financiador; 0 si no hay o no se sabe. */
  importe_financiador: number
  /** `null` = particular. */
  financiador_nombre: string | null
  turno_id: string | null
  nro_comprobante: string | null
  notas: string | null
  estado: EstadoCobro
  anulado_motivo: string | null
  registrado_por: string
  /** `null` si el perfil de quien lo registró ya no se puede leer. */
  registrado_por_nombre: string | null
}

/**
 * Resultado de la RPC `caja_del_dia(p_fecha)`. `total` y `cantidad` cuentan solo
 * lo vigente, y vienen SUMADOS DE LA BASE: no se suman importes en JavaScript.
 */
export interface CajaDelDia {
  /** "YYYY-MM-DD". */
  fecha: string
  total: number
  cantidad: number
  /** Ordenado por total, de mayor a menor. */
  por_medio: TotalPorMedio[]
  /** Ordenado por `registrado_at`, ascendente. Incluye los anulados. */
  movimientos: MovimientoCaja[]
}

/** Un servicio ACTIVO, tal como se ofrece al registrar un cobro. */
export interface ServicioParaCobro {
  id: string
  nombre: string
  precio: number
}

/** Lo que necesita el formulario de cobro; lo arma la acción `datosParaCobro`. */
export interface DatosParaCobro {
  paciente: {
    id: string
    nombre_completo: string
    archivado: boolean
    /** El financiador de la ficha (`resolverObraSocial`); `null` = particular. */
    financiador_nombre: string | null
  }
  /** Activos del consultorio, por nombre. */
  servicios: ServicioParaCobro[]
  /** Hoy en zona del consultorio, "YYYY-MM-DD". */
  hoy: string
  /** El médico o quien tiene `ver_finanzas`: puede registrar con otra fecha. */
  puede_elegir_fecha: boolean
  /** Para ofrecer el enlace a la lista de servicios cuando no hay ninguno. */
  es_medico: boolean
}

/**
 * Lo que manda el formulario de cobro. Los importes viajan como TEXTO, tal como
 * los tipeó el usuario (igual que `ServicioFormInput`): los interpreta
 * `parseImporte` en el servidor.
 */
export interface CobroFormInput {
  paciente_id: string
  /** `null` = concepto libre. */
  servicio_id: string | null
  /** Solo cuenta si `servicio_id` es `null`. */
  concepto: string
  importe_paciente: string
  /** Se atendió con el financiador de la ficha del paciente. */
  con_financiador: boolean
  /** Vacío = no se sabe. */
  importe_financiador: string
  /** `''` = todavía sin elegir. */
  medio_pago: string
  /** `null` = hoy. */
  fecha: string | null
  turno_id: string | null
  nro_comprobante: string
  notas: string
}
