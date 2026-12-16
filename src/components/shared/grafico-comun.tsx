import type { CSSProperties, ReactNode } from 'react'

/**
 * Lo que comparten los gráficos de recharts del proyecto (Estadísticas y Métricas del
 * paciente): estilo de ejes y grilla, estilo del tooltip, la leyenda propia y el
 * envoltorio del gráfico solo-impresión.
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

/**
 * Tamaño FIJO del gráfico solo-impresión, en unidades del `viewBox`. Cercano al ancho útil
 * de una hoja A4 dentro de una card, para que al escalar el texto quede casi a su tamaño.
 */
export const GRAFICO_IMPRESION = { ancho: 640, alto: 280 } as const

/**
 * `style` del gráfico solo-impresión. recharts lo aplica DESPUÉS de su ancho y alto en
 * píxeles: el contenedor pasa a ocupar el ancho disponible, con el alto derivado de la
 * proporción, y el `svg` (que tiene `viewBox`) lo llena. Así se escala sin `!important`.
 */
export const ESTILO_GRAFICO_IMPRESION: CSSProperties = {
  width: '100%',
  height: 'auto',
  aspectRatio: `${GRAFICO_IMPRESION.ancho} / ${GRAFICO_IMPRESION.alto}`,
}

/**
 * Envoltorio del gráfico solo-impresión (nota técnica 48, trampa 3).
 *
 * En pantalla vive FUERA DE LA VISTA y no con `display: none`, porque recharts mide texto
 * en el DOM y un elemento sin caja mide cero. Al imprimir pasa al flujo (`print:static`) y
 * toma el ancho de su contenedor.
 *
 * El `w-[640px]` solo le da un ancho definido mientras está fuera de la vista (el dibujo lo
 * fija `GRAFICO_IMPRESION`): no hace falta que coincidan, pero conviene que no se separen.
 * Va escrito literal porque Tailwind no genera clases interpoladas.
 */
export function GraficoSoloImpresion({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed top-0 -left-[10000px] w-[640px] print:static print:w-auto"
    >
      {children}
    </div>
  )
}
