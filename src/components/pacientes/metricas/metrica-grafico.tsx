'use client'

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  COLOR_EJE_GRAFICO,
  ESTILO_GRAFICO_IMPRESION,
  GRAFICO_IMPRESION,
  GraficoSoloImpresion,
  LeyendaGrafico,
  TICK_GRAFICO,
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_LABEL_STYLE,
} from '@/components/shared/grafico-comun'
import { formatValor } from '@/lib/parametros/formato'
import { formatFechaAR } from '@/lib/utils/format-date'
import type { Medicion, MetricaDef } from '@/types'
import { colorSerie } from './colores'

interface MetricaGraficoProps {
  metrica: MetricaDef
  /** Mediciones con algún valor de la métrica, en orden ASCENDENTE de fecha. Dos o más. */
  mediciones: Medicion[]
}

/** Alto del gráfico de pantalla (el ancho lo da `ResponsiveContainer`). */
const ALTO = 300
const MARGEN = { top: 8, right: 8, bottom: 0, left: 0 }
const DIA_LARGO = "d 'de' MMMM 'de' yyyy"
const MS_DIA = 24 * 60 * 60 * 1000

/** Clave de la serie `i` dentro de cada punto. Por posición, para no chocar con `t` ni `fecha`. */
const claveSerie = (i: number) => `s${i}`

/**
 * Hasta 5 marcas repartidas en el tiempo, sin repetir etiqueta. El formato depende del
 * lapso: dentro de unos diez meses alcanza con día y mes; más largo, mes y año.
 */
function marcasTiempo(min: number, max: number): { ticks: number[]; patron: string } {
  const lapso = max - min
  const patron = lapso > 300 * MS_DIA ? 'MMM yyyy' : 'd MMM'
  const n = 5
  const ticks: number[] = []
  const vistas = new Set<string>()
  for (let i = 0; i < n; i++) {
    const t = Math.round(min + (lapso * i) / (n - 1))
    const etiqueta = formatFechaAR(new Date(t), patron)
    if (vistas.has(etiqueta)) continue
    vistas.add(etiqueta)
    ticks.push(t)
  }
  return { ticks, patron }
}

/**
 * Dominio del eje Y ajustado a los datos (no desde cero), con aire arriba y abajo. Si
 * todos los valores son positivos, el piso no baja de cero.
 */
function dominioValores(valores: number[]): [number, number] {
  const lo = Math.min(...valores)
  const hi = Math.max(...valores)
  const aire = hi > lo ? (hi - lo) * 0.15 : Math.max(Math.abs(hi) * 0.05, 1)
  const piso = lo - aire
  return [lo >= 0 ? Math.max(0, piso) : piso, hi + aire]
}

/**
 * Evolución de una métrica: una línea por serie, un punto por registro.
 *
 * ⚠ El eje X es de TIEMPO REAL (numérico, en milisegundos): dos consultas separadas por
 * seis meses se ven más lejos que dos separadas por una semana. Un eje categórico las
 * pondría a la misma distancia.
 *
 * Dos gráficos con la misma definición (`ejesYLineas`), igual que en Estadísticas (nota
 * técnica 48, trampa 3):
 *  · **Pantalla:** `ResponsiveContainer`, tooltip y animación. No se imprime.
 *  · **Impresión:** tamaño fijo, sin tooltip y sin animación, dentro de
 *    `GraficoSoloImpresion`: fuera de la vista en pantalla, y al imprimir se escala al
 *    ancho de la card. La leyenda es HTML y sale en los dos.
 */
export function MetricaGrafico({ metrica, mediciones }: MetricaGraficoProps) {
  const { series } = metrica
  const decimales = Math.max(...series.map((s) => s.decimales))
  const formatoEje = { decimales, unidad: '' }

  const datos = mediciones.map((m) => {
    const punto: Record<string, number | string | null> = { t: Date.parse(m.fecha), fecha: m.fecha }
    series.forEach((s, i) => {
      punto[claveSerie(i)] = m.valores[s.clave] ?? null
    })
    return punto
  })

  const tiempos = datos.map((d) => d.t as number)
  const { ticks, patron } = marcasTiempo(Math.min(...tiempos), Math.max(...tiempos))
  const valores = mediciones.flatMap((m) =>
    series.map((s) => m.valores[s.clave]).filter((v): v is number => v !== undefined),
  )

  const primera = formatFechaAR(mediciones[0].fecha, DIA_LARGO)
  const ultima = formatFechaAR(mediciones[mediciones.length - 1].fecha, DIA_LARGO)
  const resumen =
    `Gráfico de líneas de ${metrica.etiqueta}: ${mediciones.length} registros, ` +
    `del ${primera} al ${ultima}.`

  /**
   * Grilla, ejes y líneas: lo que comparten los dos gráficos. Es una función y no un
   * componente para que los elementos de recharts lleguen como hijos directos del gráfico.
   */
  function ejesYLineas(animar: boolean) {
    return (
      <>
        <CartesianGrid vertical={false} stroke={COLOR_EJE_GRAFICO} strokeDasharray="3 3" />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          ticks={ticks}
          tickFormatter={(t: number) => formatFechaAR(new Date(t), patron)}
          padding={{ left: 16, right: 16 }}
          tickLine={false}
          axisLine={{ stroke: COLOR_EJE_GRAFICO }}
          tick={TICK_GRAFICO}
        />
        <YAxis
          domain={dominioValores(valores)}
          allowDecimals={decimales > 0}
          tickFormatter={(v: number) => formatValor(v, formatoEje)}
          tickLine={false}
          axisLine={false}
          tick={TICK_GRAFICO}
        />
        {series.map((s, i) => (
          <Line
            key={s.clave}
            type="linear"
            dataKey={claveSerie(i)}
            name={s.etiqueta}
            stroke={colorSerie(i)}
            strokeWidth={2}
            dot={{ r: 3, fill: colorSerie(i), strokeWidth: 0 }}
            activeDot={{ r: 5 }}
            // Si una serie no tiene valor en una consulta, la línea sigue hasta el próximo.
            connectNulls
            isAnimationActive={animar}
          />
        ))}
      </>
    )
  }

  return (
    <div>
      {/* El resumen en texto reemplaza a la lectura del SVG: `role="img"` y la capa de
          accesibilidad de recharts apagada (mismo criterio que Estadísticas). */}
      <div role="img" aria-label={resumen} style={{ height: ALTO }} className="w-full print:hidden">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={datos} margin={MARGEN} accessibilityLayer={false}>
            {ejesYLineas(true)}
            <Tooltip
              cursor={{ stroke: COLOR_EJE_GRAFICO }}
              labelFormatter={(_, payload) => {
                const fecha = payload?.[0]?.payload?.fecha
                return typeof fecha === 'string' ? formatFechaAR(fecha, DIA_LARGO) : ''
              }}
              formatter={(valor, _nombre, item) => {
                const i = series.findIndex((_, j) => claveSerie(j) === item.dataKey)
                const serie = series[i]
                if (!serie || typeof valor !== 'number') return [String(valor), _nombre]
                return [formatValor(valor, serie, { unidad: true }), serie.etiqueta]
              }}
              contentStyle={TOOLTIP_CONTENT_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <GraficoSoloImpresion>
        <LineChart
          width={GRAFICO_IMPRESION.ancho}
          height={GRAFICO_IMPRESION.alto}
          data={datos}
          margin={MARGEN}
          accessibilityLayer={false}
          style={ESTILO_GRAFICO_IMPRESION}
        >
          {ejesYLineas(false)}
        </LineChart>
      </GraficoSoloImpresion>

      {series.length > 1 && (
        <LeyendaGrafico
          series={series.map((s, i) => ({ clave: s.clave, nombre: s.etiqueta, color: colorSerie(i) }))}
        />
      )}
    </div>
  )
}
