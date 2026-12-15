import type { EstadisticasConsultorio, TurnoEstado } from '@/types'

/**
 * Derivaciones de la respuesta de `estadisticas_consultorio` que muestra la pantalla.
 * Puras y sin I/O: la RPC devuelve conteos crudos y acá se arman los cocientes.
 */

/**
 * Día desde el que se registran ausentes y cancelados. Antes del 2026-12-11 los turnos
 * se BORRABAN en vez de cancelarse (regla de negocio 15), así que un período que empieza
 * antes tiene esos números incompletos.
 */
export const INICIO_REGISTRO_ESTADOS = '2026-12-11'

/** Estados de un turno que todavía no tiene un resultado (llegó / no vino / se canceló). */
const SIN_RESULTADO: TurnoEstado[] = ['pendiente', 'confirmado', 'pendiente_confirmar']

/** Denominador del ausentismo: turnos que podían terminar en "llegó" o "no vino". */
const BASE_AUSENTISMO: TurnoEstado[] = [...SIN_RESULTADO, 'presente', 'ausente']

type PorEstado = EstadisticasConsultorio['turnos']['por_estado']

/**
 * Suma las cantidades de los estados dados. `pasado` filtra pasados (`true`), futuros
 * (`false`) o ninguno (`undefined`).
 */
export function contarTurnos(porEstado: PorEstado, estados: TurnoEstado[], pasado?: boolean): number {
  return porEstado
    .filter((f) => estados.includes(f.estado) && (pasado === undefined || f.pasado === pasado))
    .reduce((suma, f) => suma + f.cantidad, 0)
}

/** Cociente en [0, 1], o `null` si el denominador es 0. */
export function proporcion(numerador: number, denominador: number): number | null {
  return denominador > 0 ? numerador / denominador : null
}

/** Porcentaje sin decimales; "—" si no hay denominador. */
export function formatPorcentaje(valor: number | null): string {
  return valor === null ? '—' : `${Math.round(valor * 100)}%`
}

/**
 * Numerador y denominador del ausentismo: ausentes pasados y turnos pasados que podían
 * terminar en llegó o no vino. Fuente única: el porcentaje y el texto de la tarjeta salen
 * de acá, así que no pueden contar cosas distintas.
 */
export function conteoAusentismo(e: EstadisticasConsultorio): { ausentes: number; pasados: number } {
  const pt = e.turnos.por_estado
  return {
    ausentes: contarTurnos(pt, ['ausente'], true),
    pasados: contarTurnos(pt, BASE_AUSENTISMO, true),
  }
}

/** Ausentes pasados / turnos pasados que podían terminar en llegó o no vino. */
export function ausentismo(e: EstadisticasConsultorio): number | null {
  const { ausentes, pasados } = conteoAusentismo(e)
  return proporcion(ausentes, pasados)
}

/** Atendidos más de una vez / atendidos. */
export function reatencion(e: EstadisticasConsultorio): number | null {
  return proporcion(e.pacientes.mas_de_una, e.pacientes.atendidos)
}

export type ResultadoTurno =
  | 'presente'
  | 'ausente'
  | 'cancelado'
  | 'sin-registrar'
  | 'proximos'
  | 'reprogramado'

/**
 * "Qué pasó con los turnos": una fila por resultado. Las filas suman `turnos.total`
 * (los estados se reparten sin solaparse). `reprogramado` se omite si es 0.
 */
export function resultadosTurnos(e: EstadisticasConsultorio): { clave: ResultadoTurno; cantidad: number }[] {
  const pt = e.turnos.por_estado
  const filas: { clave: ResultadoTurno; cantidad: number }[] = [
    { clave: 'presente', cantidad: contarTurnos(pt, ['presente']) },
    { clave: 'ausente', cantidad: contarTurnos(pt, ['ausente']) },
    { clave: 'cancelado', cantidad: contarTurnos(pt, ['cancelado']) },
    { clave: 'sin-registrar', cantidad: contarTurnos(pt, SIN_RESULTADO, true) },
    { clave: 'proximos', cantidad: contarTurnos(pt, SIN_RESULTADO, false) },
  ]
  const reprogramado = contarTurnos(pt, ['reprogramado'])
  if (reprogramado > 0) filas.push({ clave: 'reprogramado', cantidad: reprogramado })
  return filas
}
