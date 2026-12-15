import { z } from 'zod'
import { formatFechaAR, hoyAR, parseFechaHoraAR } from '@/lib/utils/format-date'
import type { Granularidad, PeriodoClave } from '@/types'

/**
 * Período de la sección /estadisticas: de los parámetros de la URL a los INSTANTES que
 * recibe la RPC `estadisticas_consultorio`.
 *
 * Helper PURO: sin I/O, sin `Date` del runtime para derivar días. Se usa desde el Server
 * Component de la página.
 *
 * ⚠ Dos representaciones, y no se mezclan:
 *  · **Días de calendario** (`"YYYY-MM-DD"`): lo que ve y elige el usuario. La aritmética
 *    de días (sumar, restar, contar) se hace con `Date.UTC` y getters `getUTC*`, que tratan
 *    el día como un número de calendario y NO dependen de la zona del runtime. Nunca
 *    `getMonth()` / `setDate()`, que leen la zona del runtime (UTC en Vercel).
 *  · **Instantes** (ISO con offset): lo que se manda a la base. Se construyen SIEMPRE con
 *    `parseFechaHoraAR(`${dia}T00:00`)`, o sea la medianoche AR del día (nota técnica 41:
 *    un string de día sin offset contra un `timestamptz` lo interpretaría Postgres en UTC).
 *
 * Todos los rangos son SEMIABIERTOS: `hasta` es la medianoche AR del día SIGUIENTE al
 * último día incluido.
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
  todo: 'Todo el historial',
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

/**
 * Primer día que acepta un período personalizado. Es el espejo de `v_piso` de la
 * migración 049 (2000-01-01), el piso con que la RPC busca el inicio de "todo el
 * historial": hay al menos un turno con fecha corrupta en el año 0006, y nada anterior a
 * 2000 es un dato real del consultorio. Un personalizado que empieza antes cae al default.
 *
 * Además corta el caso del tipeo: un `<input type="date">` emite fechas intermedias
 * válidas mientras se escribe el año (0002, 0020, 0202…).
 */
export const FECHA_MINIMA_PERSONALIZADO = '2000-01-01'

const MS_POR_DIA = 24 * 60 * 60 * 1000

// ── Aritmética de días de calendario ──────────────────────────────────────────

const pad = (n: number, largo = 2) => String(n).padStart(largo, '0')

function diaAMs(dia: string): number {
  const [y, m, d] = dia.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function msADia(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

function sumarDias(dia: string, n: number): string {
  return msADia(diaAMs(dia) + n * MS_POR_DIA)
}

function diasEntre(desde: string, hastaExclusivo: string): number {
  return Math.round((diaAMs(hastaExclusivo) - diaAMs(desde)) / MS_POR_DIA)
}

/** Primer día del mes que está `n` meses después (o antes, si `n < 0`) del mes de `dia`. */
function inicioDeMes(dia: string, n = 0): string {
  const [y, m] = dia.split('-').map(Number)
  const indice = y * 12 + (m - 1) + n
  return `${pad(Math.floor(indice / 12), 4)}-${pad((indice % 12) + 1)}-01`
}

function mesesQueToca(desde: string, hastaInclusivo: string): number {
  const [yd, md] = desde.split('-').map(Number)
  const [yh, mh] = hastaInclusivo.split('-').map(Number)
  return (yh - yd) * 12 + (mh - md) + 1
}

/** `"YYYY-MM-DD"` que además es un día real (descarta `2026-02-31`). */
function esDiaValido(valor: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) && msADia(diaAMs(valor)) === valor
}

const instanteAR = (dia: string) => parseFechaHoraAR(`${dia}T00:00`).toISOString()

// ── Parámetros de la URL ──────────────────────────────────────────────────────

const diaSchema = z.string().refine(esDiaValido)

/** Cada parámetro inválido cae a su default por separado (`.catch`), sin tirar error. */
const paramsSchema = z.object({
  periodo: z.enum(PERIODOS).catch(PERIODO_DEFAULT),
  desde: diaSchema.optional().catch(undefined),
  hasta: diaSchema.optional().catch(undefined),
  grano: z.enum(GRANULARIDADES).optional().catch(undefined),
})

export type SearchParamsEstadisticas = Record<string, string | string[] | undefined>

const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

// ── Resultado ─────────────────────────────────────────────────────────────────

export interface RangoPeriodo {
  /** Primer día incluido (calendario AR). */
  desdeDia: string
  /** Último día incluido (calendario AR). */
  hastaDia: string
  /** Medianoche AR de `desdeDia` (ISO con offset). */
  desde: string
  /** Medianoche AR del día siguiente a `hastaDia` (exclusivo). */
  hasta: string
}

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
  anterior: RangoPeriodo | null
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

function rango(desdeDia: string, hastaExclusivoDia: string): RangoPeriodo {
  return {
    desdeDia,
    hastaDia: sumarDias(hastaExclusivoDia, -1),
    desde: instanteAR(desdeDia),
    hasta: instanteAR(hastaExclusivoDia),
  }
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
    periodo: primero(params.periodo),
    desde: primero(params.desde),
    hasta: primero(params.hasta),
    grano: primero(params.grano),
  })

  const manana = sumarDias(hoy, 1)
  let clave: PeriodoClave = p.periodo
  let actual: RangoPeriodo | null = null
  let anterior: RangoPeriodo | null = null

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
      actual = rango(p.desde, hastaExcl)
      anterior = rango(sumarDias(p.desde, -largo), p.desde)
    } else {
      clave = PERIODO_DEFAULT
    }
  }

  switch (clave) {
    case 'este-mes': {
      const inicio = inicioDeMes(hoy)
      actual = rango(inicio, inicioDeMes(hoy, 1))
      anterior = rango(inicioDeMes(hoy, -1), inicio)
      break
    }
    case 'mes-pasado': {
      const inicio = inicioDeMes(hoy, -1)
      actual = rango(inicio, inicioDeMes(hoy))
      anterior = rango(inicioDeMes(hoy, -2), inicio)
      break
    }
    case '3-meses': {
      // Hoy y los 89 días anteriores: 90 días.
      const inicio = sumarDias(hoy, -89)
      actual = rango(inicio, manana)
      anterior = rango(sumarDias(inicio, -90), inicio)
      break
    }
    case 'este-anio': {
      const anio = Number(hoy.slice(0, 4))
      const inicio = `${pad(anio, 4)}-01-01`
      actual = rango(inicio, `${pad(anio + 1, 4)}-01-01`)
      anterior = rango(`${pad(anio - 1, 4)}-01-01`, inicio)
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
      hasta: instanteAR(manana),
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

// ── Textos ────────────────────────────────────────────────────────────────────

/**
 * Un día de calendario en texto largo. ⚠ Se ancla al MEDIODÍA AR antes de formatear:
 * `new Date('2026-12-01')` es medianoche UTC, que en AR todavía es el 30 de noviembre.
 */
export function diaLargo(dia: string): string {
  return formatFechaAR(parseFechaHoraAR(`${dia}T12:00`), "d 'de' MMMM 'de' yyyy")
}

/** "1 de diciembre de 2026 – 31 de diciembre de 2026", o "Todo el historial". */
export function describirRango(desdeDia: string | null, hastaDia: string): string {
  if (desdeDia === null) return PERIODO_LABELS.todo
  return `${diaLargo(desdeDia)} – ${diaLargo(hastaDia)}`
}
