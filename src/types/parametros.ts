// ============================================================
// parametros.ts
// Tipos del catálogo de parámetros clínicos y de las métricas del paciente.
//
// ⚠ Son tipos GENÉRICOS a propósito: `clave` y `modulo` son `string`, no una unión de
// literales. El catálogo concreto (`lib/parametros/catalogo.ts`) es el que tiene los
// literales; estos tipos tienen que servir también para el catálogo de otro profesional,
// o para parámetros que el profesional defina y que no existan en el código.
//
// ⚠ Todo lo que está acá es SERIALIZABLE (sin funciones): las definiciones viajan de un
// Server Component a Client Components, y el catálogo de cada profesional podría venir
// mañana de la base como datos.
// ============================================================

import type { Consulta } from './consulta'
import type { RangoDias } from './periodo'
// ⚠ Import de tipo desde `lib/`: las fórmulas son parte del catálogo, y sus ids (que
// nombran parámetros concretos) no se escriben fuera de `lib/parametros/`.
import type { FormulaParametro } from '@/lib/parametros/calculos'

export type { FormulaParametro }

/**
 * Columnas de `consultas` cuyo valor es numérico. Se deriva de `Consulta`: si una columna
 * deja de existir o deja de ser numérica, el catálogo deja de compilar.
 */
export type ColumnaNumericaConsulta = {
  [K in keyof Consulta]-?: Consulta[K] extends number | null ? K : never
}[keyof Consulta]

/**
 * De dónde sale el valor de un parámetro. Unión discriminada por `tipo`: el día que haya
 * parámetros guardados en un campo flexible se suma una tercera rama, y el `switch`
 * exhaustivo de `lib/parametros/mediciones.ts` deja de compilar hasta atenderla.
 */
export type OrigenParametro =
  | { tipo: 'columna'; columna: ColumnaNumericaConsulta }
  | {
      tipo: 'calculado'
      formula: FormulaParametro
      /** Claves de OTROS parámetros, en el orden en que la fórmula las recibe. */
      entradas: readonly string[]
    }

/** Rango válido de CARGA (lo que acepta el formulario). No es un rango de referencia clínico. */
export interface RangoCarga {
  min: number
  max: number
}

export interface ModuloParametros {
  id: string
  etiqueta: string
  /** Orden de presentación entre módulos. */
  orden: number
}

export interface ParametroDef {
  /** Identificador estable. Hoy coincide con el nombre de la columna; no tiene por qué. */
  clave: string
  /** `id` del módulo al que pertenece. */
  modulo: string
  etiqueta: string
  unidad: string
  /** Decimales con los que se muestra (no con los que se guarda). */
  decimales: number
  /** `null` en los calculados: no se cargan. */
  rango: RangoCarga | null
  graficable: boolean
  origen: OrigenParametro
}

/** Una métrica de dos o más series que se grafican juntas (p. ej. la presión arterial). */
export interface MetricaCompuestaDef {
  id: string
  etiqueta: string
  /** Claves de parámetros, en el orden de las series. */
  claves: readonly string[]
}

/** Todo lo que necesitan las funciones de métricas. Se pasa como argumento, nunca se importa. */
export interface CatalogoParametros {
  modulos: readonly ModuloParametros[]
  parametros: readonly ParametroDef[]
  compuestas: readonly MetricaCompuestaDef[]
}

/** Valores de una consulta, ya desacoplados de las columnas de donde salieron. */
export interface Medicion {
  consultaId: string
  /** Instante ISO (con offset). Se formatea con `formatFechaAR`. */
  fecha: string
  /** Solo las claves con valor: una clave ausente es "no se midió". */
  valores: Record<string, number>
}

/** Lo que una serie necesita para mostrarse: sale del parámetro, sin el origen. */
export type SerieMetrica = Pick<ParametroDef, 'clave' | 'etiqueta' | 'unidad' | 'decimales'>

/** Lo que se elige en el selector de Métricas. */
export interface MetricaDef {
  id: string
  etiqueta: string
  /** `id` del módulo (el del primer parámetro, en las compuestas). */
  modulo: string
  series: SerieMetrica[]
}

export interface MetricaConDatos extends MetricaDef {
  /**
   * Mediciones con al menos un valor de alguna de sus series, entre las que se contaron
   * (todo el historial o solo las del período). Puede ser 0 en el conteo de un período.
   */
  registros: number
}

export interface GrupoMetricas {
  modulo: Pick<ModuloParametros, 'id' | 'etiqueta'>
  metricas: MetricaConDatos[]
}

/**
 * Período resuelto de Métricas del paciente (lo arma `resolverPeriodoMetricas`, en
 * `lib/parametros/periodo.ts`). `rango` es `null` solo en "Todo el historial": sin
 * filtro, ni siquiera hacia adelante.
 */
export type PeriodoMetricas =
  | { tipo: 'todo'; clave: 'todo'; rango: null }
  | { tipo: 'preajuste'; clave: string; rango: RangoDias }
  | { tipo: 'personalizado'; clave: 'personalizado'; rango: RangoDias }
