import type { CSSProperties } from 'react'

/**
 * Lo que comparten los gráficos de recharts del proyecto (Estadísticas y Métricas del
 * paciente): estilo de ejes y grilla, estilo del tooltip y la leyenda propia.
 *
 * Sin `'use client'` y sin hooks: lo importan Client Components, pero no lo necesita.
 */

/** Color de grilla y línea de ejes. */
export const COLOR_EJE_GRAFICO = 'var(--border)'

/** Ticks de los ejes. */
export const TICK_GRAFICO = { fill: 'var(--muted-foreground)', fontSize: 12 }

/** Caja del tooltip, con los tokens de popover. */
export const TOOLTIP_CONTENT_STYLE: CSSProperties = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius)',
  color: 'var(--popover-foreground)',
  fontSize: 12,
}

/** Título del tooltip (la fecha o el intervalo). */
export const TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: 'var(--foreground)',
  fontWeight: 600,
  marginBottom: 4,
}

export interface SerieLeyenda {
  clave: string
  nombre: string
  color: string
}

/**
 * Leyenda propia, en HTML y no con `<Legend>` de recharts: esa se posiciona en absoluto
 * con anchos en píxeles, que no acompañan al gráfico cuando se escala al imprimir.
 */
export function LeyendaGrafico({ series }: { series: readonly SerieLeyenda[] }) {
  return (
    <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((s) => (
        <li key={s.clave} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
          {s.nombre}
        </li>
      ))}
    </ul>
  )
}
