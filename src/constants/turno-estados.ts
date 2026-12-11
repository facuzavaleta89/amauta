import type { LucideIcon } from 'lucide-react'
import { Ban, CalendarClock, Check, Clock, UserCheck, UserX } from 'lucide-react'
import type { TurnoEstado } from '@/types/turno'
import { OCUPA_LA_FRANJA } from '@/lib/agenda/estados'

/**
 * Estados de turno: etiqueta, ícono y cómo se ven en el calendario, en UN solo lugar.
 * Mismo patrón que `constants/turno-categorias.ts`.
 *
 * ⚠ ESTADO ≠ CATEGORÍA. La categoría es el tipo de evento y es la ÚNICA que tiene
 * color. El estado es el ciclo de vida del turno (pendiente → confirmado →
 * presente/ausente) y se comunica con ÍCONO y PALABRA, nunca con un color propio.
 * La única variación visual es `apagado`, que neutraliza la card (gris de la paleta,
 * no un color de estado).
 *
 * ⚠ Es un `Record<TurnoEstado, …>` EXHAUSTIVO a propósito: si se suma un valor a
 * `TurnoEstado`, esto deja de compilar hasta que alguien decida su etiqueta, su
 * ícono y si se ve en el calendario.
 *
 * El ORDEN de las claves es el orden del selector del formulario de turnos.
 */
export interface EstadoStyle {
  /** Texto completo: selector del formulario, badge del dashboard y calendario. */
  label: string
  icon: LucideIcon
  /**
   * Si el calendario muestra la marca del estado (ícono, y palabra en semana/día).
   * `false` en los dos "pendiente": son el estado por defecto de la mayoría de los
   * turnos, así que en la grilla "sin marca" significa "sin confirmar".
   */
  mostrarEnCalendario: boolean
  /**
   * El turno LIBERA la franja: el calendario lo dibuja con la card neutra y el
   * nombre tachado.
   *
   * Se DERIVA de `OCUPA_LA_FRANJA` (`lib/agenda/estados.ts`, módulo neutro): es su
   * negado, el mismo criterio que usa el chequeo de solapamiento del servidor. No se
   * escribe a mano.
   */
  apagado: boolean
}

export const ESTADO_STYLES: Record<TurnoEstado, EstadoStyle> = {
  pendiente: {
    label: 'Pendiente',
    icon: Clock,
    mostrarEnCalendario: false,
    apagado: !OCUPA_LA_FRANJA.pendiente,
  },
  confirmado: {
    label: 'Confirmado',
    icon: Check,
    mostrarEnCalendario: true,
    apagado: !OCUPA_LA_FRANJA.confirmado,
  },
  presente: {
    label: 'Presente',
    icon: UserCheck,
    mostrarEnCalendario: true,
    apagado: !OCUPA_LA_FRANJA.presente,
  },
  ausente: {
    label: 'Ausente',
    icon: UserX,
    mostrarEnCalendario: true,
    apagado: !OCUPA_LA_FRANJA.ausente,
  },
  cancelado: {
    label: 'Cancelado',
    icon: Ban,
    mostrarEnCalendario: true,
    apagado: !OCUPA_LA_FRANJA.cancelado,
  },
  reprogramado: {
    label: 'Reprogramado',
    icon: CalendarClock,
    mostrarEnCalendario: true,
    apagado: !OCUPA_LA_FRANJA.reprogramado,
  },
  pendiente_confirmar: {
    label: 'Pendiente de confirmar',
    icon: Clock,
    mostrarEnCalendario: false,
    apagado: !OCUPA_LA_FRANJA.pendiente_confirmar,
  },
}

/** Orden de aparición en el selector del formulario. */
export const ESTADOS: TurnoEstado[] = Object.keys(ESTADO_STYLES) as TurnoEstado[]

/**
 * Estilo de un estado, con fallback a `pendiente` para los valores que puedan venir
 * nulos o desconocidos (las filas de supabase-js llegan sin tipar).
 */
export function estadoStyle(estado: string | null | undefined): EstadoStyle {
  return ESTADO_STYLES[estado as TurnoEstado] ?? ESTADO_STYLES.pendiente
}
