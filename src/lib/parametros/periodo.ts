/**
 * Período de Métricas del paciente: de los parámetros de la URL al rango de días que se
 * muestra, y el filtro de mediciones por ese rango.
 *
 * ⚠ Ninguna función importa la lista de preajustes ni el catálogo: la lista se recibe
 * como argumento (ver `preajustes.ts`). Y nada acá sabe de qué profesión se trata ni cada
 * cuánto se ve a un paciente.
 *
 * Definición, en días de calendario AR (`lib/utils/dias-calendario.ts`):
 *  · **Preajuste** de N meses: desde el MISMO DÍA de hace N meses de calendario
 *    (inclusive; si ese día no existe en el mes de destino, el último día de ese mes)
 *    hasta hoy (inclusive). ⚠ Meses de calendario, no una cantidad fija de días: es
 *    distinto de "Últimos 3 meses" de Estadísticas, que son 90 días.
 *  · **Todo el historial:** sin filtro, ni siquiera hacia adelante.
 *  · **Personalizado:** "Desde" y "Hasta", dos días inclusivos.
 * Los límites pasan a instantes con la medianoche AR, en un rango SEMIABIERTO.
 *
 * Helper PURO: sin I/O, sin `Date` del runtime para derivar días. "Hoy" sale de `hoyAR()`
 * y se puede inyectar para probar.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

import { formatFechaAR, hoyAR } from '@/lib/utils/format-date'
import {
  ETIQUETA_TODO_EL_HISTORIAL,
  FECHA_MINIMA_PERSONALIZADO,
  esDiaValido,
  rangoDias,
  restarMeses,
  sumarDias,
} from '@/lib/utils/dias-calendario'
import { primerParametro, type ParametrosUrl } from '@/lib/validations/shared'
import type { PeriodoMetricas, PreajustePeriodo } from '@/types'

/** Valor del `?periodo=` de "Todo el historial". Es también el período sin `?periodo=`. */
export const PERIODO_TODO = 'todo'
/** Valor del `?periodo=` del rango elegido a mano (con `?desde=` y `?hasta=`). */
export const PERIODO_PERSONALIZADO = 'personalizado'

export const ETIQUETA_PERIODO_TODO = ETIQUETA_TODO_EL_HISTORIAL
export const ETIQUETA_PERIODO_PERSONALIZADO = 'Personalizado'

const TODO: PeriodoMetricas = { tipo: 'todo', clave: PERIODO_TODO, rango: null }

/**
 * Un preajuste usable: meses enteros positivos y una clave que no pise a los dos fijos.
 * La lista es una constante del código, así que esto no debería filtrar nada; si algún
 * día la lista viene de afuera, una entrada mal formada se ignora en vez de romper.
 */
function preajusteValido(p: PreajustePeriodo): boolean {
  return (
    Number.isInteger(p.meses) &&
    p.meses > 0 &&
    p.clave !== PERIODO_TODO &&
    p.clave !== PERIODO_PERSONALIZADO
  )
}

/** Los preajustes que se ofrecen, en el orden de la lista. */
export function preajustesValidos(preajustes: readonly PreajustePeriodo[]): PreajustePeriodo[] {
  return preajustes.filter(preajusteValido)
}

/**
 * Traduce los parámetros de la URL al período efectivo.
 *
 * - Sin `?periodo=`, con `todo`, o con una clave que no está en `preajustes`: todo el
 *   historial.
 * - `personalizado` con un rango inválido (falta un día, no es un día real, empieza antes
 *   del 2000-01-01 o `desde > hasta`): todo el historial.
 * - Un parámetro repetido vale por su primer valor.
 *
 * @param params - `searchParams` de la página.
 * @param preajustes - Los preajustes que se ofrecen. Lo decide la página.
 * @param hoy - Día de hoy en AR (`"YYYY-MM-DD"`). Por defecto `hoyAR()`.
 */
export function resolverPeriodoMetricas(
  params: ParametrosUrl,
  preajustes: readonly PreajustePeriodo[],
  hoy: string = hoyAR(),
): PeriodoMetricas {
  const clave = primerParametro(params.periodo)
  if (clave === undefined || clave === PERIODO_TODO) return TODO

  if (clave === PERIODO_PERSONALIZADO) {
    const desde = primerParametro(params.desde)
    const hasta = primerParametro(params.hasta)
    if (
      desde === undefined ||
      hasta === undefined ||
      !esDiaValido(desde) ||
      !esDiaValido(hasta) ||
      desde < FECHA_MINIMA_PERSONALIZADO ||
      desde > hasta
    ) {
      return TODO
    }
    return { tipo: 'personalizado', clave: PERIODO_PERSONALIZADO, rango: rangoDias(desde, sumarDias(hasta, 1)) }
  }

  const preajuste = preajustesValidos(preajustes).find((p) => p.clave === clave)
  if (!preajuste) return TODO
  return {
    tipo: 'preajuste',
    clave: preajuste.clave,
    rango: rangoDias(restarMeses(hoy, preajuste.meses), sumarDias(hoy, 1)),
  }
}

/**
 * Lo que tiene una `fecha` (instante ISO con offset): una `Medicion`, por ejemplo.
 * El filtro no necesita saber más.
 */
interface ConFecha {
  fecha: string
}

/**
 * Las que caen en el rango semiabierto `[desde, hasta)`, en el orden en que llegan.
 * Con `rango === null` (todo el historial), todas.
 */
export function filtrarPorRango<T extends ConFecha>(
  items: readonly T[],
  rango: PeriodoMetricas['rango'],
): T[] {
  if (!rango) return [...items]
  const desde = Date.parse(rango.desde)
  const hasta = Date.parse(rango.hasta)
  return items.filter((item) => {
    const t = Date.parse(item.fecha)
    return t >= desde && t < hasta
  })
}

/**
 * Con qué rango arrancan "Desde" y "Hasta" al elegir Personalizado: el que se está
 * viendo. Con un período, su rango. Con todo el historial, del día del primer registro
 * mostrado hasta hoy (o hasta el día del último, si es posterior a hoy); sin registros,
 * hoy y hoy.
 *
 * @param items - Lo que se está mostrando, en orden ascendente de fecha.
 */
export function rangoVisible(
  periodo: PeriodoMetricas,
  items: readonly ConFecha[],
  hoy: string = hoyAR(),
): { desdeDia: string; hastaDia: string } {
  if (periodo.rango) return { desdeDia: periodo.rango.desdeDia, hastaDia: periodo.rango.hastaDia }
  if (items.length === 0) return { desdeDia: hoy, hastaDia: hoy }
  const primero = formatFechaAR(items[0].fecha, 'yyyy-MM-dd')
  const ultimo = formatFechaAR(items[items.length - 1].fecha, 'yyyy-MM-dd')
  return { desdeDia: primero < hoy ? primero : hoy, hastaDia: ultimo > hoy ? ultimo : hoy }
}
