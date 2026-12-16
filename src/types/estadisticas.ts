// ============================================================
// estadisticas.ts
// Tipos de la sección /estadisticas (solo médico, solo lectura)
// ============================================================

import type { TurnoEstado } from './turno'

/** Tamaño de cada intervalo de la serie temporal. */
export type Granularidad = 'dia' | 'semana' | 'mes'

/** Períodos que ofrece el selector de /estadisticas (valor del `?periodo=`). */
export type PeriodoClave =
  | 'este-mes'
  | 'mes-pasado'
  | '3-meses'
  | 'este-anio'
  | 'todo'
  | 'personalizado'

/**
 * Bloques de /estadisticas que el médico puede mostrar u ocultar desde "Personalizar".
 * La preferencia vive en `localStorage` (ver `hooks/use-bloques-estadisticas.ts`).
 */
export type BloqueEstadisticas = 'resumen' | 'evolucion' | 'turnos' | 'pacientes'

/** Una combinación estado × pasado/futuro con su cantidad (solo las que son > 0). */
export interface EstadisticasPorEstado {
  estado: TurnoEstado
  /** `fecha_inicio < now()` al momento de la consulta. */
  pasado: boolean
  cantidad: number
}

/** Un intervalo de la serie temporal. */
export interface EstadisticasIntervalo {
  /**
   * ⚠ FECHA DE CALENDARIO AR (`"YYYY-MM-DD"`), NO un instante. `new Date(desde)` la lee
   * como medianoche UTC y la muestra como el día anterior: anclarla con
   * `parseFechaHoraAR(`${desde}T12:00`)` antes de formatear.
   */
  desde: string
  turnos: number
  consultas: number
}

/**
 * Respuesta de la RPC `estadisticas_consultorio` (migración 049).
 *
 * ⚠ Es la forma del `jsonb` que arma la función, no una fila. El proyecto no tiene tipos
 * generados de la base, así que en el servidor se valida con
 * `estadisticasConsultorioSchema` (`lib/validations/estadisticas.schema.ts`) antes de usarla.
 */
export interface EstadisticasConsultorio {
  /** Inicio efectivo del período (timestamptz). `null` solo en "todo el historial" sin datos. */
  desde: string | null
  /** Fin del período, exclusivo (timestamptz). */
  hasta: string
  granularidad: Granularidad
  turnos: {
    /** Turnos `turno_medico` con `fecha_inicio` en el período. */
    total: number
    /** La suma de `cantidad` es igual a `total`. */
    por_estado: EstadisticasPorEstado[]
    /** Turnos distintos que se movieron a OTRO día (según `turnos_audit_log`). Fuera de la suma. */
    reprogramados: number
  }
  consultas: {
    /** Consultas `finalizada` con `fecha_hora` en el período. */
    total: number
  }
  pacientes: {
    atendidos: number
    nuevos: number
    recurrentes: number
    una_vez: number
    mas_de_una: number
  }
  /** Todos los intervalos del período, en orden (incluidos los que están en cero). */
  serie: EstadisticasIntervalo[]
}
