import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { formatPorcentaje, proporcion } from '@/lib/estadisticas/metricas'

export interface FilaBarra {
  clave: string
  etiqueta: string
  icono?: LucideIcon
  cantidad: number
  /** Tono apagado: resultados que todavía no son un resultado (sin registrar, próximos). */
  apagada?: boolean
}

interface ListaBarrasProps {
  filas: FilaBarra[]
  /** Denominador del porcentaje y del largo de cada barra. */
  total: number
}

/**
 * Lista de barras horizontales: etiqueta, cantidad y porcentaje sobre `total`. Sin
 * librería de gráficos a propósito: son pocas filas y el texto ya dice todo; la barra es
 * un refuerzo visual y va `aria-hidden`.
 */
export function ListaBarras({ filas, total }: ListaBarrasProps) {
  return (
    <ul className="space-y-3">
      {filas.map((fila) => {
        const p = proporcion(fila.cantidad, total)
        const Icono = fila.icono
        return (
          <li key={fila.clave} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-foreground">
                {Icono && <Icono className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                <span className="truncate">{fila.etiqueta}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                <span className="font-medium text-foreground">{fila.cantidad}</span>
                {' · '}
                {formatPorcentaje(p)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className={cn('h-full rounded-full', fila.apagada ? 'bg-primary/35' : 'bg-primary')}
                style={{ width: `${(p ?? 0) * 100}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
