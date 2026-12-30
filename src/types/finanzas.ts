// ============================================================
// finanzas.ts
// Tipos de la sección Finanzas (gestión del consultorio, no
// contabilidad formal). Migraciones 052 (servicios), 053 (cobros)
// y 055 (deudas y cuenta del paciente).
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

// ── Cobros, deudas y caja (migraciones 053 y 055) ───────────────────────────
// Vocabulario: lo que el usuario llama "atención" es un CARGO en el código (lo
// que se debe por una atención); un COBRO es un pago, y se aplica a un cargo.
// El tercero que cubre una parte (obra social, prepaga, mutual) se llama
// "financiador". "Obra social" es solo el texto que ve el usuario
// (`lib/finanzas/financiador.ts`).
//
// ⚠ Los tipos que siguen son la forma del `jsonb` que devuelven las funciones de
// la base, no filas de tabla. Se validan en el servidor con sus schemas
// (`caja.schema.ts`, `cuenta.schema.ts`, `deudas.schema.ts`), anotados con
// estos tipos: si uno cambia y el otro no, deja de compilar.
//
// ⚠ Los importes llegan SUMADOS O RESTADOS DE LA BASE (saldo, pagado, totales).
// La pantalla no hace cuentas con ellos (nota técnica 55).

/** Estado de un cobro (un pago): no se borra ni se edita, se anula. */
export type EstadoCobro = 'vigente' | 'anulado'

/** Total de un medio de pago en `caja_del_dia().por_medio`. Sumado en la base. */
export interface TotalPorMedio {
  /** El texto guardado en el cobro (no se restringe a la lista actual de medios). */
  medio_pago: string
  total: number
  cantidad: number
}

/** A qué atención se aplicó un pago de la caja (`movimientos[].atenciones`). */
export interface AtencionDelPago {
  cargo_id: string
  /** Día de la atención, "YYYY-MM-DD"; puede ser anterior al del pago. */
  fecha: string
  concepto: string
  /** Lo que este pago aplicó a esa atención. */
  importe: number
  /** `true`: el pago nació junto con la atención. `false`: pagó una deuda. */
  inicial: boolean
  /** Lo que cubre el financiador; 0 si no hay o no se sabe. */
  importe_financiador: number
  /** `null` = particular. */
  financiador_nombre: string | null
  turno_id: string | null
  nro_comprobante: string | null
  notas: string | null
}

/**
 * Un pago del día, como lo devuelve `caja_del_dia().movimientos`.
 *
 * La función conserva además, por compatibilidad, las claves sueltas de la 053
 * (`concepto`, `turno_id`…). No se declaran acá a propósito: se usa `atenciones`
 * y el schema las descarta.
 */
export interface MovimientoCaja {
  cobro_id: string
  /** Instante en que se registró (`cobros.created_at`); puede ser otro día que el de la caja. */
  registrado_at: string
  paciente_id: string
  /** `null` si quien mira no tiene permiso para ver pacientes. */
  paciente_nombre: string | null
  medio_pago: string
  /** Lo que entró a la caja. */
  importe: number
  estado: EstadoCobro
  anulado_motivo: string | null
  registrado_por: string
  /** `null` si el perfil de quien lo registró ya no se puede leer. */
  registrado_por_nombre: string | null
  /** Hoy, siempre una. */
  atenciones: AtencionDelPago[]
  /** Anular este pago anularía también la atención que nació con él. */
  anula_atencion: boolean
}

/** Una atención del día que todavía debe algo (`caja_del_dia().sin_cobrar`). */
export interface AtencionSinCobrar {
  cargo_id: string
  paciente_id: string
  /** `null` si quien mira no tiene permiso para ver pacientes. */
  paciente_nombre: string | null
  concepto: string
  importe_paciente: number
  pagado: number
  saldo: number
  turno_id: string | null
}

/**
 * Resultado de la RPC `caja_del_dia(p_fecha)`. `total` y `cantidad` cuentan solo
 * lo vigente, y vienen SUMADOS DE LA BASE.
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
  /** Las atenciones de ese día que deben algo, en orden de registro. */
  sin_cobrar: AtencionSinCobrar[]
  sin_cobrar_total: number
}

/**
 * Cómo está cobrado un turno (`estado_cobro_turno`). La función devuelve `null`
 * a quien no puede saberlo.
 */
export interface EstadoCobroTurno {
  /** `cubierto`: la atención no tenía importe para el paciente. */
  estado: 'sin_registrar' | 'pendiente' | 'pagado' | 'cubierto'
  cargo_id: string | null
  importe_paciente: number | null
  saldo: number | null
}

/** Estado de una atención en la cuenta del paciente. */
export type EstadoAtencion = 'pendiente' | 'parcial' | 'pagada' | 'cubierta' | 'anulada'

/** Un pago de una atención, en la cuenta del paciente. */
export interface PagoDeAtencion {
  cobro_id: string
  /** Día del pago, "YYYY-MM-DD". */
  fecha: string
  /** Lo que el pago aplicó a esta atención. */
  importe: number
  medio_pago: string
  estado: EstadoCobro
  anulado_motivo: string | null
  /** El pago nació junto con la atención. */
  inicial: boolean
  registrado_por: string
  registrado_at: string
}

/** Una atención de la cuenta del paciente, con sus pagos. */
export interface AtencionCuenta {
  cargo_id: string
  /** "YYYY-MM-DD". */
  fecha: string
  concepto: string
  /** Lo que le corresponde pagar al paciente. */
  importe_paciente: number
  /** Suma de los pagos vigentes. */
  pagado: number
  /** Lo que todavía debe; 0 si está anulada. */
  saldo: number
  importe_financiador: number
  financiador_nombre: string | null
  turno_id: string | null
  nro_comprobante: string | null
  notas: string | null
  estado: EstadoAtencion
  anulado_motivo: string | null
  creado_por: string
  creado_at: string
  /** En orden de registro. Incluye los anulados. */
  pagos: PagoDeAtencion[]
}

/**
 * Resultado de `cuenta_paciente(p_paciente_id)`.
 *
 * `alcance`: `completo` con "Ver finanzas"; `pendiente` (solo "Registrar cobros")
 * trae lo que debe, de cualquier fecha, y lo de hoy. `saldo` y `pendientes`
 * cuentan siempre todo lo que debe el paciente.
 */
export interface CuentaPaciente {
  paciente_id: string
  alcance: 'completo' | 'pendiente'
  saldo: number
  pendientes: number
  /** De la más nueva a la más vieja. */
  atenciones: AtencionCuenta[]
}

/** Un paciente que debe, en `deudas_consultorio().pacientes`. */
export interface DeudaPaciente {
  paciente_id: string
  /** `null` si quien mira no tiene permiso para ver pacientes. */
  paciente_nombre: string | null
  /** Cuántas atenciones deben algo. */
  atenciones: number
  /** Día de la atención impaga más vieja, "YYYY-MM-DD". */
  desde: string
  saldo: number
}

/** Resultado de `deudas_consultorio()`. Ordenado de mayor a menor deuda. */
export interface DeudasConsultorio {
  total: number
  /** Cuántos pacientes deben. */
  cantidad: number
  pacientes: DeudaPaciente[]
}

/** Un servicio ACTIVO, tal como se ofrece al registrar una atención. */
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
  /**
   * Lo que el paciente ya debe, de `cuenta_paciente`. `null` si no se pudo saber
   * (el formulario se usa igual, sin el aviso).
   */
  deuda: { saldo: number; pendientes: number } | null
}

/** Cuánto paga ahora el paciente de lo que le corresponde. */
export type ModoPago = 'todo' | 'parte' | 'nada'

/**
 * Lo que manda el formulario de cobro: una atención y, si paga algo ahora, su
 * pago. Los importes viajan como TEXTO, tal como los tipeó el usuario: los
 * interpreta `parseImporte` en el servidor.
 */
export interface CargoFormInput {
  paciente_id: string
  /** `null` = concepto libre. */
  servicio_id: string | null
  /** Solo cuenta si `servicio_id` es `null`. */
  concepto: string
  /** Lo que le corresponde pagar al paciente. Cero solo con financiador. */
  importe_paciente: string
  modo_pago: ModoPago
  /** Lo que paga ahora; solo cuenta con `modo_pago: 'parte'`. */
  importe_pagado: string
  /** Se atendió con el financiador de la ficha del paciente. */
  con_financiador: boolean
  /** Vacío = no se sabe. */
  importe_financiador: string
  /** `''` = todavía sin elegir. Solo cuenta si paga algo ahora. */
  medio_pago: string
  /** `null` = hoy. */
  fecha: string | null
  turno_id: string | null
  nro_comprobante: string
  notas: string
}

/** Lo que necesita el formulario de pago de una atención; lo arma `datosParaPago`. */
export interface DatosParaPago {
  atencion: {
    cargo_id: string
    paciente_id: string
    /** "YYYY-MM-DD": el pago no puede ser anterior. */
    fecha: string
    concepto: string
    importe_paciente: number
    pagado: number
    saldo: number
  }
  hoy: string
  puede_elegir_fecha: boolean
}

/** Lo que manda el formulario de pago. El importe viaja como texto. */
export interface PagoFormInput {
  cargo_id: string
  /** Solo para revalidar la cuenta de ese paciente; la base usa el del cargo. */
  paciente_id: string
  importe: string
  /** `''` = todavía sin elegir. */
  medio_pago: string
  /** `null` = hoy. */
  fecha: string | null
}
