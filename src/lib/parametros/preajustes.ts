/**
 * Preajustes de período de Métricas del paciente: "los últimos N meses de calendario".
 *
 * ⚠ Son DATOS, en el mismo espíritu que el catálogo de parámetros: ninguna función los
 * importa. La página es el único lugar que decide qué lista se pasa
 * (`resolverPeriodoMetricas`, el selector). El día que cada profesión tenga sus
 * preajustes, cambia qué lista se pasa; la lógica no se toca.
 *
 * "Todo el historial" y "Personalizado" NO están acá: son fijos y los agrega la lógica.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

import type { PreajustePeriodo } from '@/types'

export const PREAJUSTES_PERIODO: readonly PreajustePeriodo[] = [
  { clave: '1-mes', etiqueta: 'Último mes', meses: 1 },
  { clave: '3-meses', etiqueta: 'Últimos 3 meses', meses: 3 },
  { clave: '6-meses', etiqueta: 'Últimos 6 meses', meses: 6 },
  { clave: '12-meses', etiqueta: 'Último año', meses: 12 },
]
