import { formatFechaAR, parseFechaHoraAR } from '@/lib/utils/format-date'
import type { RangoDias } from '@/types'

/**
 * Días de CALENDARIO argentino (`"YYYY-MM-DD"`) y rangos de días: la aritmética, el piso
 * de fechas válidas, el paso a instantes y los textos de un rango.
 *
 * Lo comparten los períodos de `/estadisticas` (`lib/estadisticas/periodo.ts`) y los de
 * Métricas del paciente (`lib/parametros/periodo.ts`).
 *
 * Módulo NEUTRO y PURO: sin I/O, sin imports de servidor ni de React. ⚠ No formatea por su
 * cuenta: todo texto sale de `formatFechaAR` (`format-date.ts`, la casa del formateo).
 *
 * ⚠ Dos representaciones, y no se mezclan:
 *  · **Días de calendario** (`"YYYY-MM-DD"`): lo que ve y elige el usuario. La aritmética
 *    (sumar, restar, contar) se hace con `Date.UTC` y getters `getUTC*`, que tratan el día
 *    como un número de calendario y NO dependen de la zona del runtime. Nunca
 *    `getMonth()` / `setDate()`, que leen la zona del runtime (UTC en Vercel).
 *  · **Instantes** (ISO con offset): lo que se compara contra un `timestamptz`. Se
 *    construyen SIEMPRE con `medianocheAR(dia)` (nota técnica 41: un string de día sin
 *    offset lo interpretaría Postgres en UTC).
 *
 * Todos los rangos son SEMIABIERTOS: `hasta` es la medianoche AR del día SIGUIENTE al
 * último día incluido.
 */

/**
 * Primer día que acepta un rango elegido a mano. Es el espejo de `v_piso` de la migración
 * 049 (2000-01-01), el piso con que la RPC de Estadísticas busca el inicio de "todo el
 * historial": hay al menos un turno con fecha corrupta en el año 0006, y nada anterior a
 * 2000 es un dato real de un consultorio. ⚠ Si se cambia uno, cambiar el otro (nota 47).
 *
 * Además corta el caso del tipeo: un `<input type="date">` emite fechas intermedias
 * válidas mientras se escribe el año (0002, 0020, 0202…).
 */
export const FECHA_MINIMA_PERSONALIZADO = '2000-01-01'

/** Etiqueta del período sin límites, en Estadísticas y en Métricas. */
export const ETIQUETA_TODO_EL_HISTORIAL = 'Todo el historial'

const MS_POR_DIA = 24 * 60 * 60 * 1000

const pad = (n: number, largo = 2) => String(n).padStart(largo, '0')

function diaAMs(dia: string): number {
  const [y, m, d] = dia.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function msADia(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** `"YYYY-MM-DD"` que además es un día real (descarta `2026-02-31`). */
export function esDiaValido(valor: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) && msADia(diaAMs(valor)) === valor
}

export function sumarDias(dia: string, n: number): string {
  return msADia(diaAMs(dia) + n * MS_POR_DIA)
}

/** Días entre `desde` (incluido) y `hastaExclusivo` (excluido). */
export function diasEntre(desde: string, hastaExclusivo: string): number {
  return Math.round((diaAMs(hastaExclusivo) - diaAMs(desde)) / MS_POR_DIA)
}

/** Primer día del mes que está `n` meses después (o antes, si `n < 0`) del mes de `dia`. */
export function inicioDeMes(dia: string, n = 0): string {
  const [y, m] = dia.split('-').map(Number)
  const indice = y * 12 + (m - 1) + n
  return `${pad(Math.floor(indice / 12), 4)}-${pad((indice % 12) + 1)}-01`
}

/** Cuántos meses de calendario toca el rango (el primero y el último cuentan enteros). */
export function mesesQueToca(desde: string, hastaInclusivo: string): number {
  const [yd, md] = desde.split('-').map(Number)
  const [yh, mh] = hastaInclusivo.split('-').map(Number)
  return (yh - yd) * 12 + (mh - md) + 1
}

const esBisiesto = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** Días del mes `m` (1 a 12) del año `y`. Aritmética pura, sin `Date`. */
function diasDelMes(y: number, m: number): number {
  if (m === 2) return esBisiesto(y) ? 29 : 28
  return [4, 6, 9, 11].includes(m) ? 30 : 31
}

/**
 * El mismo día de hace `n` meses de CALENDARIO (no una cantidad fija de días). Si ese día
 * no existe en el mes de destino, el último día de ese mes: 31 de mayo menos 3 meses es
 * el 28 de febrero, o el 29 si el año es bisiesto.
 */
export function restarMeses(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number)
  const indice = y * 12 + (m - 1) - n
  const anio = Math.floor(indice / 12)
  const mes = (indice % 12) + 1
  return `${pad(anio, 4)}-${pad(mes)}-${pad(Math.min(d, diasDelMes(anio, mes)))}`
}

/** Medianoche AR de un día de calendario, como instante ISO. */
export const medianocheAR = (dia: string) => parseFechaHoraAR(`${dia}T00:00`).toISOString()

/**
 * Rango de días con sus dos instantes. Recibe el día SIGUIENTE al último incluido, que
 * es lo que sale natural de la aritmética de un rango semiabierto.
 */
export function rangoDias(desdeDia: string, hastaExclusivoDia: string): RangoDias {
  return {
    desdeDia,
    hastaDia: sumarDias(hastaExclusivoDia, -1),
    desde: medianocheAR(desdeDia),
    hasta: medianocheAR(hastaExclusivoDia),
  }
}

// ── Textos ────────────────────────────────────────────────────────────────────

/**
 * ⚠ Un día de calendario se ancla al MEDIODÍA AR antes de formatear: `new Date('2026-12-01')`
 * es medianoche UTC, que en AR todavía es el 30 de noviembre.
 */
const formatDia = (dia: string, patron: string) =>
  formatFechaAR(parseFechaHoraAR(`${dia}T12:00`), patron)

/** "1 de diciembre de 2026". */
export function diaLargo(dia: string): string {
  return formatDia(dia, "d 'de' MMMM 'de' yyyy")
}

/** "01/12/2026": un día en números, para listas. */
export function diaCorto(dia: string): string {
  return formatDia(dia, 'dd/MM/yyyy')
}

/** "1 de diciembre de 2026 – 31 de diciembre de 2026", o "Todo el historial". */
export function describirRango(desdeDia: string | null, hastaDia: string): string {
  if (desdeDia === null) return ETIQUETA_TODO_EL_HISTORIAL
  return `${diaLargo(desdeDia)} – ${diaLargo(hastaDia)}`
}

/** "21 sep 2026 – 21 dic 2026": para mostrar al lado de un selector. */
export function describirRangoCorto(desdeDia: string, hastaDia: string): string {
  return `${formatDia(desdeDia, 'd MMM yyyy')} – ${formatDia(hastaDia, 'd MMM yyyy')}`
}
