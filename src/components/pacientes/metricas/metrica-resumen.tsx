import { formatCambio, formatValor } from '@/lib/parametros/formato'
import { resumenSerie } from '@/lib/parametros/metricas'
import { formatFechaAR } from '@/lib/utils/format-date'
import type { Medicion, MetricaDef } from '@/types'
import { colorSerie } from './colores'

interface MetricaResumenProps {
  metrica: MetricaDef
  /** Mediciones de la métrica, en orden ASCENDENTE de fecha (solo las del período). */
  mediciones: Medicion[]
  /** Hay un período elegido: el último registro es "del período", no del historial. */
  delPeriodo?: boolean
}

const DIA = 'd MMM yyyy'

/**
 * Último valor de cada serie y, con dos o más registros, el cambio respecto del primero.
 * Con un período elegido, los dos son del período (el llamador pasa solo esas mediciones).
 *
 * ⚠ Sin colores ni flechas de "mejor" o "peor": que un valor suba o baje no es bueno ni
 * malo en general (depende del parámetro y del paciente). Tampoco rangos de referencia
 * ni metas. El punto de color identifica la serie en el gráfico, nada más.
 */
export function MetricaResumen({ metrica, mediciones, delPeriodo = false }: MetricaResumenProps) {
  const varias = metrica.series.length > 1

  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {metrica.series.map((serie, i) => {
        const r = resumenSerie(mediciones, serie)
        if (!r) return null
        const cambio = r.primero ? formatCambio(r.ultimo.valor - r.primero.valor, serie) : null

        return (
          <div key={serie.clave} className="space-y-1">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {varias && (
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: colorSerie(i) }} />
              )}
              {serie.etiqueta} · {delPeriodo ? 'último registro del período' : 'último registro'}
            </dt>
            <dd className="space-y-0.5">
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {formatValor(r.ultimo.valor, serie, { unidad: true })}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatFechaAR(r.ultimo.fecha, DIA)}
                {r.primero && (
                  <>
                    {' · '}
                    {cambio ?? 'Sin cambios'} desde el {formatFechaAR(r.primero.fecha, DIA)}
                  </>
                )}
              </p>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
