/**
 * Fórmulas de los parámetros calculados. El catálogo las nombra por id (`origen.formula`)
 * y no guarda la función, para seguir siendo datos serializables.
 *
 * Cada fórmula recibe los valores de sus `entradas` en el orden que declara el catálogo,
 * todos de la MISMA medición, y devuelve `null` si no se puede calcular.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

type Formula = (entradas: readonly number[]) => number | null

/**
 * IMC = peso (kg) / talla (m)², a 1 decimal.
 *
 * ⚠ Es la misma regla que ya usan, cada uno por su cuenta, `consulta-detail.tsx` (dos
 * veces: la vista y el formulario) y `lib/pdf/consulta-template.tsx`: `toFixed(1)` sobre
 * `peso / (talla / 100)²`. Acá se redondea con `toFixed` también, para que el valor del
 * gráfico sea idéntico al que muestra la historia clínica.
 */
function imc([peso, talla]: readonly number[]): number | null {
  if (!(peso > 0) || !(talla > 0)) return null
  return Number((peso / Math.pow(talla / 100, 2)).toFixed(1))
}

export const FORMULAS = {
  imc,
} as const satisfies Record<string, Formula>

/**
 * Ids de las fórmulas conocidas: se derivan del registro, así que una fórmula nueva
 * existe para el catálogo en cuanto se agrega acá. (`types/parametros.ts` lo re-exporta.)
 */
export type FormulaParametro = keyof typeof FORMULAS
