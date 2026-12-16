import type { BloqueEstadisticas } from '@/types'

/**
 * Bloques de /estadisticas, en el orden en que aparecen en la página. Módulo NEUTRO: lo
 * leen el hook de la preferencia y el menú "Personalizar", los dos del lado del cliente.
 */
export const BLOQUES_ESTADISTICAS = [
  'resumen',
  'evolucion',
  'turnos',
  'pacientes',
] as const satisfies readonly BloqueEstadisticas[]

export const BLOQUE_LABELS: Record<BloqueEstadisticas, string> = {
  resumen: 'Resumen',
  evolucion: 'Turnos y consultas',
  turnos: 'Qué pasó con los turnos',
  pacientes: 'Pacientes',
}
