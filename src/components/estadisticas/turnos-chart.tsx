'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatFechaAR, parseFechaHoraAR } from '@/lib/utils/format-date'
import type { EstadisticasIntervalo, Granularidad } from '@/types'

/** Etiqueta corta del eje X y etiqueta larga del tooltip, por granularidad. */
const PATRONES: Record<Granularidad, { eje: string; tooltip: string; unidad: string }> = {
  dia: { eje: 'd MMM', tooltip: "EEEE d 'de' MMMM 'de' yyyy", unidad: 'día' },
  semana: { eje: 'd MMM', tooltip: "'Semana del' d 'de' MMMM 'de' yyyy", unidad: 'semana' },
  mes: { eje: 'MMM yyyy', tooltip: "MMMM 'de' yyyy", unidad: 'mes' },
}

/** Las dos series: las leen las barras de los dos gráficos y la leyenda. */
const SERIES = [
  { clave: 'turnos', nombre: 'Turnos agendados', color: 'var(--chart-1)' },
  { clave: 'consultas', nombre: 'Consultas realizadas', color: 'var(--chart-2)' },
] as const

const MARGEN = { top: 8, right: 8, bottom: 0, left: -16 }

/** Alto del gráfico de pantalla (el ancho lo da `ResponsiveContainer`). */
const ALTO_PANTALLA = 300

/**
 * Tamaño FIJO del gráfico de impresión, en unidades del `viewBox`. Cercano al ancho útil
 * de una hoja A4 dentro de la card, para que al escalar el texto quede casi a su tamaño.
 */
const IMPRESION = { ancho: 640, alto: 280 }

const TICK = { fill: 'var(--muted-foreground)', fontSize: 12 }

/**
 * ⚠ `desde` es una FECHA DE CALENDARIO, no un instante: `new Date('2026-12-01')` es
 * medianoche UTC y en AR se mostraría como 30 de noviembre. Se ancla al mediodía AR.
 */
function formatearDia(dia: string, patron: string): string {
  return formatFechaAR(parseFechaHoraAR(`${dia}T12:00`), patron)
}

/**
 * Grilla, ejes y barras: lo que comparten el gráfico de pantalla y el de impresión. Es una
 * función y no un componente para que los elementos de recharts lleguen como hijos
 * directos del gráfico.
 */
function ejesYBarras(animar: boolean) {
  return (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
      <XAxis
        dataKey="eje"
        tickLine={false}
        axisLine={{ stroke: 'var(--border)' }}
        tick={TICK}
        minTickGap={12}
      />
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={TICK} />
      {SERIES.map((s) => (
        <Bar
          key={s.clave}
          dataKey={s.clave}
          name={s.nombre}
          fill={s.color}
          radius={[3, 3, 0, 0]}
          isAnimationActive={animar}
        />
      ))}
    </>
  )
}

/**
 * Leyenda propia, en HTML y no con `<Legend>` de recharts: esa se posiciona en absoluto
 * con anchos en píxeles, que no acompañan al gráfico cuando se escala al imprimir.
 */
function Leyenda() {
  return (
    <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {SERIES.map((s) => (
        <li key={s.clave} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
          {s.nombre}
        </li>
      ))}
    </ul>
  )
}

interface TurnosChartProps {
  serie: EstadisticasIntervalo[]
  granularidad: Granularidad
  totalTurnos: number
  totalConsultas: number
}

/**
 * Dos gráficos con la misma definición:
 *  · **Pantalla:** `ResponsiveContainer`, tooltip y animación. No se imprime.
 *  · **Impresión:** tamaño fijo, sin tooltip y sin animación. Entre Ctrl+P y la captura de
 *    la hoja no corre JavaScript, así que un gráfico responsivo se quedaría con el ancho de
 *    la pantalla. En pantalla vive FUERA DE LA VISTA y no con `display: none`, porque
 *    recharts mide texto en el DOM; al imprimir pasa al flujo y se escala con CSS: el
 *    contenedor de recharts toma `width: 100%` y `aspect-ratio`, y el `svg` (que tiene
 *    `viewBox`) lo llena.
 */
export function TurnosChart({ serie, granularidad, totalTurnos, totalConsultas }: TurnosChartProps) {
  const patron = PATRONES[granularidad]
  const datos = serie.map((s) => ({
    ...s,
    eje: formatearDia(s.desde, patron.eje),
    detalle: formatearDia(s.desde, patron.tooltip),
  }))

  const resumen =
    serie.length > 0
      ? `Gráfico de barras por ${patron.unidad}, del ${formatearDia(serie[0].desde, "d 'de' MMMM 'de' yyyy")} ` +
        `al ${formatearDia(serie[serie.length - 1].desde, "d 'de' MMMM 'de' yyyy")}: ` +
        `${totalTurnos} turnos agendados y ${totalConsultas} consultas realizadas en total.`
      : 'Gráfico de barras sin datos.'

  return (
    <div>
      {/* El resumen en texto reemplaza a la lectura del SVG: `role="img"` y la capa de
          accesibilidad de recharts apagada, para no exponer cientos de barras al lector. */}
      <div role="img" aria-label={resumen} style={{ height: ALTO_PANTALLA }} className="w-full print:hidden">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={MARGEN} accessibilityLayer={false}>
            {ejesYBarras(true)}
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.detalle ?? ''}
              contentStyle={{
                background: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                color: 'var(--popover-foreground)',
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--foreground)', fontWeight: 600, marginBottom: 4 }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Fuera de la vista en pantalla; en impresión, al flujo. El `w-[640px]` solo le da
          un ancho definido mientras está fuera de la vista (el dibujo lo fija `IMPRESION`):
          no hace falta que coincidan, pero conviene que no se separen. */}
      <div
        aria-hidden
        className="pointer-events-none fixed top-0 -left-[10000px] w-[640px] print:static print:w-auto"
      >
        <BarChart
          width={IMPRESION.ancho}
          height={IMPRESION.alto}
          data={datos}
          margin={MARGEN}
          accessibilityLayer={false}
          // recharts aplica `style` DESPUÉS de su ancho y alto en píxeles: el contenedor
          // pasa a ocupar el ancho disponible, con el alto derivado de la proporción.
          style={{
            width: '100%',
            height: 'auto',
            aspectRatio: `${IMPRESION.ancho} / ${IMPRESION.alto}`,
          }}
        >
          {ejesYBarras(false)}
        </BarChart>
      </div>

      <Leyenda />
    </div>
  )
}
