/**
 * ⚠⚠ El ÚNICO lugar que sabe que hoy los valores clínicos salen de COLUMNAS de
 * `consultas`. Todo lo demás (página, métricas, componentes) trabaja con `Medicion`.
 *
 * El día que existan parámetros guardados en un campo flexible, se cambia acá:
 * `columnasConsulta` pide además ese campo, y `medicionesDesdeConsultas` lo lee en una
 * rama nueva del `switch` (que no compila hasta tenerla, por el chequeo exhaustivo).
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

import type { Consulta, Medicion, ParametroDef } from '@/types'
import { FORMULAS } from './calculos'

/** Lo mínimo que tiene que traer cada fila: lo demás son las columnas que pide el catálogo. */
export type FilaConsultaMediciones = Pick<Consulta, 'id' | 'fecha_hora'> & Record<string, unknown>

/**
 * Columnas que hay que pedirle a `consultas` para armar las mediciones: `id`, `fecha_hora`
 * y las de los parámetros de tipo `columna`, sin repetir. El llamador las une con `, ` en
 * el `.select()`; no tiene que saber cuáles son.
 */
export function columnasConsulta(parametros: readonly ParametroDef[]): string[] {
  const columnas = new Set<string>(['id', 'fecha_hora'])
  for (const p of parametros) {
    if (p.origen.tipo === 'columna') columnas.add(p.origen.columna)
  }
  return [...columnas]
}

/**
 * PostgREST devuelve `numeric` como número JSON, pero no hay tipos generados que lo
 * garanticen: se acepta también un string numérico, y cualquier otra cosa es "sin valor".
 */
function aNumero(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/**
 * Filas de `consultas` → mediciones, con los calculados incluidos.
 *
 * - Los calculados se resuelven DESPUÉS de las columnas, con valores de la misma fila.
 *   Un calculado que dependa de otro calculado tiene que ir después en el catálogo.
 * - Una fila sin ningún valor no produce medición: no aporta nada a ninguna métrica.
 * - Conserva el orden de las filas.
 */
export function medicionesDesdeConsultas(
  filas: readonly FilaConsultaMediciones[],
  parametros: readonly ParametroDef[],
): Medicion[] {
  const mediciones: Medicion[] = []

  for (const fila of filas) {
    const valores: Record<string, number> = {}

    for (const p of parametros) {
      const origen = p.origen
      switch (origen.tipo) {
        case 'columna': {
          const v = aNumero(fila[origen.columna])
          if (v !== null) valores[p.clave] = v
          break
        }
        case 'calculado':
          // Segunda pasada, abajo.
          break
        default: {
          const sinAtender: never = origen
          throw new Error(`Origen de parámetro sin atender: ${JSON.stringify(sinAtender)}`)
        }
      }
    }

    for (const p of parametros) {
      if (p.origen.tipo !== 'calculado') continue
      const entradas = p.origen.entradas.map((clave) => valores[clave])
      if (entradas.some((v) => v === undefined)) continue
      const v = FORMULAS[p.origen.formula](entradas)
      if (v !== null && Number.isFinite(v)) valores[p.clave] = v
    }

    if (Object.keys(valores).length > 0) {
      mediciones.push({ consultaId: fila.id, fecha: fila.fecha_hora, valores })
    }
  }

  return mediciones
}
