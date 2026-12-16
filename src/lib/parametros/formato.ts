/**
 * Formato de valores de parámetros: decimales del parámetro y coma decimal (es-AR).
 *
 * Recibe la forma estructural `{ decimales, unidad }`, así que sirve tanto para un
 * `ParametroDef` como para una `SerieMetrica`.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

import type { SerieMetrica } from '@/types'

type Formato = Pick<SerieMetrica, 'decimales' | 'unidad'>

const formateadores = new Map<number, Intl.NumberFormat>()

function formateador(decimales: number): Intl.NumberFormat {
  let f = formateadores.get(decimales)
  if (!f) {
    f = new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    })
    formateadores.set(decimales, f)
  }
  return f
}

/** Une número y unidad. El `%` va pegado, como en la historia clínica ("6,5%"); el resto, con espacio. */
function conUnidad(numero: string, unidad: string): string {
  if (!unidad) return numero
  return unidad === '%' ? `${numero}%` : `${numero} ${unidad}`
}

/** `72,5` o `72,5 kg`. */
export function formatValor(valor: number, formato: Formato, opciones?: { unidad?: boolean }): string {
  const numero = formateador(formato.decimales).format(valor)
  return opciones?.unidad ? conUnidad(numero, formato.unidad) : numero
}

/**
 * Diferencia con signo explícito y signo menos tipográfico: `+1,2 kg`, `−2,6 kg`.
 * Se redondea a los decimales del parámetro ANTES de decidir el signo, para no mostrar
 * un "−0,0". Devuelve `null` si, redondeada, es cero.
 */
export function formatCambio(diferencia: number, formato: Formato): string | null {
  const redondeada = Number(diferencia.toFixed(formato.decimales))
  if (redondeada === 0) return null
  const signo = redondeada > 0 ? '+' : '−'
  return `${signo}${formatValor(Math.abs(redondeada), formato, { unidad: true })}`
}
