import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatValor } from '@/lib/parametros/formato'
import { formatFechaAR } from '@/lib/utils/format-date'
import type { Medicion, MetricaDef } from '@/types'

interface MetricaTablaProps {
  metrica: MetricaDef
  /** Mediciones con algún valor de la métrica, en cualquier orden: la tabla las invierte por fecha. */
  mediciones: Medicion[]
}

/**
 * Una fila por consulta con algún valor de la métrica, de la más reciente a la más vieja.
 * Sin enlace por fila: la historia clínica no tiene URL por consulta.
 */
export function MetricaTabla({ metrica, mediciones }: MetricaTablaProps) {
  const filas = [...mediciones].sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha))

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fecha</TableHead>
          {metrica.series.map((s) => (
            <TableHead key={s.clave} className="text-right">
              {s.etiqueta} ({s.unidad})
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {filas.map((m) => (
          <TableRow key={m.consultaId}>
            <TableCell>{formatFechaAR(m.fecha, 'd MMM yyyy')}</TableCell>
            {metrica.series.map((s) => {
              const v = m.valores[s.clave]
              return (
                <TableCell key={s.clave} className="text-right tabular-nums">
                  {v === undefined ? <span className="text-muted-foreground">—</span> : formatValor(v, s)}
                </TableCell>
              )
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
