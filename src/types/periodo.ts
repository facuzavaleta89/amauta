// ============================================================
// periodo.ts
// Rangos de días de calendario y preajustes de período.
// Los usan Estadísticas (`lib/estadisticas/periodo.ts`) y Métricas del paciente
// (`lib/parametros/periodo.ts`); la aritmética vive en `lib/utils/dias-calendario.ts`.
// ============================================================

/** Un rango de días de calendario AR, inclusivo, con los dos instantes del rango semiabierto. */
export interface RangoDias {
  /** Primer día incluido (`"YYYY-MM-DD"`, calendario AR). */
  desdeDia: string
  /** Último día incluido (`"YYYY-MM-DD"`, calendario AR). */
  hastaDia: string
  /** Medianoche AR de `desdeDia` (ISO con offset). Incluido. */
  desde: string
  /** Medianoche AR del día siguiente a `hastaDia` (ISO con offset). Excluido. */
  hasta: string
}

/**
 * Un período que se elige con un clic: "los últimos N meses de calendario, hasta hoy".
 *
 * ⚠ Son DATOS, como el catálogo de parámetros: la lógica recibe la lista como argumento y
 * no la importa. El día que cada profesión tenga sus preajustes, cambia qué lista se pasa.
 */
export interface PreajustePeriodo {
  /** Valor del `?periodo=` en la URL. No puede ser `todo` ni `personalizado` (son fijos). */
  clave: string
  etiqueta: string
  /** Meses de calendario hacia atrás. Entero positivo. */
  meses: number
}
