// ============================================================================
// errores.ts — De la CLAVE que devuelven las funciones de Finanzas a un texto.
// ----------------------------------------------------------------------------
// Las funciones de la base de la migración 053 (`registrar_cobro`,
// `anular_cobro`, `caja_del_dia`) rechazan con una clave estable en `message`
// (`finanzas.algo`) y `code` 42501 (permiso) o P0001 (regla). La clave es el
// contrato: el texto para el usuario se decide acá, en un solo lugar.
//
// Módulo NEUTRO y PURO (sin servidor ni React). Lo usan las acciones de
// servidor y la página de la caja.
//
// ⚠ La clave se lee POR FORMA (`message` de un objeto), nunca con
// `instanceof Error`: el error que devuelve supabase-js es un objeto plano
// (CLAUDE.md → convenciones, `catch`).
// ============================================================================

import { FINANCIADOR } from './financiador'

/** Qué estaba haciendo el usuario: cambia el texto de `finanzas.sin_permiso`. */
export type AccionFinanzas = 'registrar' | 'anular' | 'caja'

const SIN_PERMISO: Record<AccionFinanzas, string> = {
  registrar:
    'Para registrar cobros hacen falta los permisos «Registrar cobros» y «Ver pacientes».',
  anular: 'No tenés permiso para anular cobros.',
  caja: 'No tenés permiso para ver la caja.',
}

const GENERICO: Record<AccionFinanzas, string> = {
  registrar: 'No se pudo registrar el cobro. Intentá de nuevo.',
  anular: 'No se pudo anular el cobro. Intentá de nuevo.',
  caja: 'No se pudo cargar la caja. Recargá la página o intentá más tarde.',
}

/** Texto de cada clave, salvo `finanzas.sin_permiso`, que depende de la acción. */
const MENSAJES = {
  'finanzas.no_autenticado': 'Tu sesión venció. Volvé a ingresar.',
  'finanzas.sin_consultorio': 'Tu usuario no está vinculado a un consultorio.',
  'finanzas.paciente_no_encontrado': 'No se encontró el paciente.',
  'finanzas.paciente_archivado':
    'El paciente está archivado. Reactivalo para registrarle un cobro.',
  'finanzas.servicio_no_disponible': 'Ese servicio ya no está disponible. Elegí otro.',
  'finanzas.concepto_invalido': 'Escribí el concepto (hasta 120 caracteres).',
  'finanzas.importe_invalido': 'El importe que paga el paciente no es válido.',
  'finanzas.importe_financiador_invalido':
    `El importe que cubre la ${FINANCIADOR.nombre} no es válido.`,
  'finanzas.paciente_sin_obra_social':
    `El paciente no tiene ${FINANCIADOR.nombre} cargada en su ficha.`,
  'finanzas.importe_financiador_sin_obra_social':
    `Para anotar lo que cubre la ${FINANCIADOR.nombre}, elegí «${FINANCIADOR.opcionCon}».`,
  'finanzas.medio_pago_invalido': 'Elegí el medio de pago.',
  'finanzas.texto_demasiado_largo':
    'El número de comprobante o la nota son demasiado largos.',
  'finanzas.fecha_invalida': 'La fecha no puede ser futura.',
  'finanzas.fecha_solo_hoy': 'Solo podés registrar y ver cobros de hoy.',
  'finanzas.turno_no_corresponde':
    'El turno no corresponde a este paciente. Recargá la página.',
  'finanzas.turno_ya_cobrado': 'Este turno ya tiene un cobro registrado.',
  'finanzas.motivo_invalido': 'Escribí el motivo (entre 3 y 300 caracteres).',
  'finanzas.cobro_no_encontrado': 'No se encontró el cobro. Recargá la página.',
  'finanzas.cobro_ya_anulado': 'Ese cobro ya estaba anulado.',
  'finanzas.anular_solo_propio_del_dia':
    'Solo podés anular los cobros que registraste vos, el mismo día. Pedile al titular que lo anule.',
} as const satisfies Record<string, string>

type ClaveConMensaje = keyof typeof MENSAJES

/** Textos que la app reusa fuera de un error de la base (mismo texto, una sola vez). */
export const MENSAJE_FINANZAS = MENSAJES

/** Texto de "sin permiso" para una acción (el mismo que la clave `finanzas.sin_permiso`). */
export function mensajeSinPermisoFinanzas(accion: AccionFinanzas): string {
  return SIN_PERMISO[accion]
}

/** La clave `finanzas.algo` de un error, o `null` si el error no trae una. */
export function claveDeErrorFinanzas(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message.startsWith('finanzas.')) return message
  }
  return null
}

function tieneMensaje(clave: string): clave is ClaveConMensaje {
  return Object.hasOwn(MENSAJES, clave)
}

/**
 * Texto para el usuario a partir de un error de una función de Finanzas.
 *
 * Una clave desconocida, o un error sin clave (red, función inexistente porque la
 * migración no está aplicada, forma inesperada), se registra en el log del
 * servidor y se responde con un texto genérico.
 */
export function mensajeErrorFinanzas(error: unknown, accion: AccionFinanzas): string {
  const clave = claveDeErrorFinanzas(error)
  if (clave === 'finanzas.sin_permiso') return SIN_PERMISO[accion]
  if (clave !== null && tieneMensaje(clave)) return MENSAJES[clave]
  console.error(`[finanzas] error sin traducir (${accion}):`, error)
  return GENERICO[accion]
}
