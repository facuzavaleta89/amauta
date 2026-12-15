'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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

/**
 * ⚠ `desde` es una FECHA DE CALENDARIO, no un instante: `new Date('2026-12-01')` es
 * medianoche UTC y en AR se mostraría como 30 de noviembre. Se ancla al mediodía AR.
 */
function formatearDia(dia: string, patron: string): string {
  return formatFechaAR(parseFechaHoraAR(`${dia}T12:00`), patron)
}

const ALTO = 300

interface TurnosChartProps {
  serie: EstadisticasIntervalo[]
  granularidad: Granularidad
  totalTurnos: number
  totalConsultas: number
}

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
    // El resumen en texto reemplaza a la lectura del SVG: `role="img"` y la capa de
    // accesibilidad de recharts apagada, para no exponer cientos de barras al lector.
    <div role="img" aria-label={resumen} style={{ height: ALTO }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={datos}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="eje"
            tickLine={false}
            axisLine={{ stroke: 'var(--border)' }}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            minTickGap={12}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          />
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
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }}
          />
          <Bar dataKey="turnos" name="Turnos agendados" fill="var(--chart-1)" radius={[3, 3, 0, 0]} />
          <Bar
            dataKey="consultas"
            name="Consultas realizadas"
            fill="var(--chart-2)"
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
