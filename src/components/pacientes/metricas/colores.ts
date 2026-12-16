/**
 * Color de cada serie de una métrica, por POSICIÓN (no por parámetro): la primera serie
 * va en `--chart-1`, la segunda en `--chart-2`. Lo leen el gráfico, su leyenda y el
 * resumen, para que el punto de color de cada uno coincida.
 */
const COLORES_SERIE = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

export function colorSerie(indice: number): string {
  return COLORES_SERIE[indice % COLORES_SERIE.length]
}
