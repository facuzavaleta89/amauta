import { z } from 'zod'
import { hoyAR } from '@/lib/utils/format-date'
import {
  ETIQUETA_TODO_EL_HISTORIAL,
  FECHA_MINIMA_PERSONALIZADO,
  diasEntre,
  esDiaValido,
  inicioDeMes,
  medianocheAR,
  mesesQueToca,
  rangoDias,
  sumarDias,
} from '@/lib/utils/dias-calendario'
import { primerParametro, type ParametrosUrl } from '@/lib/validations/shared'
import type { Granularidad, PeriodoClave, RangoDias } from '@/types'

/**
 * Período de la sección /estadisticas: de los parámetros de la URL a los INSTANTES que
 * recibe la RPC `estadisticas_consultorio`.
 *
 * Helper PURO: sin I/O, sin `Date` del runtime para derivar días. Se usa desde el Server
 * Component de la página. La aritmética de días de calendario, el piso de fechas, el paso
 * a instantes y los textos de un rango viven en `lib/utils/dias-calendario.ts`, que
 * comparte con Métricas del paciente.
 *
 * Todos los rangos son SEMIABIERTOS: `hasta` es la medianoche AR del día SIGUIENTE al
 * último día incluido.
 *
 * ⚠ "Últimos 3 meses" son 90 días, NO tres meses de calendario (a diferencia de Métricas):
 * acá el período se compara con el anterior de igual largo.
 */

export const PERIODOS = [
  'este-mes',
  'mes-pasado',
  '3-meses',
  'este-anio',
  'todo',
  'personalizado',
] as const satisfies readonly PeriodoClave[]

export const PERIODO_DEFAULT: PeriodoClave = 'este-mes'

export const PERIODO_LABELS: Record<PeriodoClave, string> = {
  'este-mes': 'Este mes',
  'mes-pasado': 'Mes pasado',
  '3-meses': 'Últimos 3 meses',
  'este-anio': 'Este año',
  todo: ETIQUETA_TODO_EL_HISTORIAL,
  personalizado: 'Personalizado',
}

export const GRANULARIDADES = ['dia', 'semana', 'mes'] as const satisfies readonly Granularidad[]

export const GRANULARIDAD_LABELS: Record<Granularidad, string> = {
  dia: 'Día',
  semana: 'Semana',
  mes: 'Mes',
}

/** Tope de intervalos de la RPC (ver migración 049). */
const MAX_INTERVALOS = 400

// ── Parámetros de la URL ──────────────────────────────────────────────────────

const diaSchema = z.string().refine(esDiaValido)

/** Cada parámetro inválido cae a su default por separado (`.catch`), sin tirar error. */
const paramsSchema = z.object({
  periodo: z.enum(PERIODOS).catch(PERIODO_DEFAULT),
  desde: diaSchema.optional().catch(undefined),
  hasta: diaSchema.optional().catch(undefined),
  grano: z.enum(GRANULARIDADES).optional().catch(undefined),
})

export type SearchParamsEstadisticas = ParametrosUrl

// ── Resultado ─────────────────────────────────────────────────────────────────

export interface PeriodoResuelto {
  clave: PeriodoClave
  /** `desdeDia`/`desde` son `null` solo en `'todo'`: la RPC resuelve el inicio. */
  desdeDia: string | null
  hastaDia: string
  desde: string | null
  hasta: string
  granularidad: Granularidad
  granularidadesPermitidas: Granularidad[]
  /** Período inmediatamente anterior para comparar; `null` en `'todo'`. */
  anterior: RangoDias | null
}

function granularidadesPermitidas(dias: number | null): Granularidad[] {
  if (dias === null) return ['semana', 'mes']
  const permitidas: Granularidad[] = []
  if (dias <= 92) permitidas.push('dia')
  if (dias <= 731) permitidas.push('semana')
  permitidas.push('mes')
  return permitidas
}

function granularidadPorDefecto(dias: number | null): Granularidad {
  if (dias === null) return 'mes'
  if (dias <= 31) return 'dia'
  if (dias <= 186) return 'semana'
  return 'mes'
}

/**
 * Traduce los parámetros de la URL al período efectivo.
 *
 * @param params - `searchParams` de la página.
 * @param hoy - Día de hoy en AR (`"YYYY-MM-DD"`). Por defecto `hoyAR()`; se recibe solo
 *              para poder probar el helper con una fecha fija.
 */
export function resolverPeriodo(
  params: SearchParamsEstadisticas,
  hoy: string = hoyAR()
): PeriodoResuelto {
  const p = paramsSchema.parse({
    periodo: primerParametro(params.periodo),
    desde: primerParametro(params.desde),
    hasta: primerParametro(params.hasta),
    grano: primerParametro(params.grano),
  })

  const manana = sumarDias(hoy, 1)
  let clave: PeriodoClave = p.periodo
  let actual: RangoDias | null = null
  let anterior: RangoDias | null = null

  if (clave === 'personalizado') {
    // Días inclusivos. Si faltan, vienen al revés, empiezan antes del piso o el rango
    // excede el tope de la RPC incluso por mes, se cae al default.
    if (
      p.desde &&
      p.hasta &&
      p.desde >= FECHA_MINIMA_PERSONALIZADO &&
      p.desde <= p.hasta &&
      mesesQueToca(p.desde, p.hasta) <= MAX_INTERVALOS
    ) {
      const hastaExcl = sumarDias(p.hasta, 1)
      const largo = diasEntre(p.desde, hastaExcl)
      actual = rangoDias(p.desde, hastaExcl)
      anterior = rangoDias(sumarDias(p.desde, -largo), p.desde)
    } else {
      clave = PERIODO_DEFAULT
    }
  }

  switch (clave) {
    case 'este-mes': {
      const inicio = inicioDeMes(hoy)
      actual = rangoDias(inicio, inicioDeMes(hoy, 1))
      anterior = rangoDias(inicioDeMes(hoy, -1), inicio)
      break
    }
    case 'mes-pasado': {
      const inicio = inicioDeMes(hoy, -1)
      actual = rangoDias(inicio, inicioDeMes(hoy))
      anterior = rangoDias(inicioDeMes(hoy, -2), inicio)
      break
    }
    case '3-meses': {
      // Hoy y los 89 días anteriores: 90 días.
      const inicio = sumarDias(hoy, -89)
      actual = rangoDias(inicio, manana)
      anterior = rangoDias(sumarDias(inicio, -90), inicio)
      break
    }
    case 'este-anio': {
      // 1 de enero de este año: el inicio del mes de hoy, menos los meses ya corridos.
      const inicio = inicioDeMes(hoy, -(Number(hoy.slice(5, 7)) - 1))
      actual = rangoDias(inicio, inicioDeMes(inicio, 12))
      anterior = rangoDias(inicioDeMes(inicio, -12), inicio)
      break
    }
    case 'todo':
    case 'personalizado':
      break
  }

  const dias = actual ? diasEntre(actual.desdeDia, sumarDias(actual.hastaDia, 1)) : null
  const permitidas = granularidadesPermitidas(dias)
  const granularidad =
    p.grano && permitidas.includes(p.grano) ? p.grano : granularidadPorDefecto(dias)

  if (!actual) {
    // 'todo': el inicio lo resuelve la RPC (el dato más antiguo del tenant).
    return {
      clave,
      desdeDia: null,
      hastaDia: hoy,
      desde: null,
      hasta: medianocheAR(manana),
      granularidad,
      granularidadesPermitidas: permitidas,
      anterior: null,
    }
  }

  return {
    clave,
    desdeDia: actual.desdeDia,
    hastaDia: actual.hastaDia,
    desde: actual.desde,
    hasta: actual.hasta,
    granularidad,
    granularidadesPermitidas: permitidas,
    anterior,
  }
}
