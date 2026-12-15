import { CalendarDays } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ESTADO_STYLES } from '@/constants/turno-estados'
import {
  INICIO_REGISTRO_ESTADOS,
  resultadosTurnos,
  type ResultadoTurno,
} from '@/lib/estadisticas/metricas'
import { formatFechaAR, parseFechaHoraAR } from '@/lib/utils/format-date'
import type { EstadisticasConsultorio } from '@/types'
import { ListaBarras, type FilaBarra } from './lista-barras'

/** Etiqueta, ícono y tono de cada resultado. Los cuatro estados reales salen de `ESTADO_STYLES`. */
const PRESENTACION: Record<ResultadoTurno, Omit<FilaBarra, 'clave' | 'cantidad'>> = {
  presente: { etiqueta: ESTADO_STYLES.presente.label, icono: ESTADO_STYLES.presente.icon },
  ausente: { etiqueta: ESTADO_STYLES.ausente.label, icono: ESTADO_STYLES.ausente.icon },
  cancelado: { etiqueta: ESTADO_STYLES.cancelado.label, icono: ESTADO_STYLES.cancelado.icon },
  'sin-registrar': {
    etiqueta: 'Sin registrar',
    icono: ESTADO_STYLES.pendiente.icon,
    apagada: true,
  },
  proximos: { etiqueta: 'Próximos', icono: CalendarDays, apagada: true },
  reprogramado: {
    etiqueta: ESTADO_STYLES.reprogramado.label,
    icono: ESTADO_STYLES.reprogramado.icon,
  },
}

export function TurnosResultados({ datos }: { datos: EstadisticasConsultorio }) {
  const filas: FilaBarra[] = resultadosTurnos(datos).map((f) => ({
    clave: f.clave,
    cantidad: f.cantidad,
    ...PRESENTACION[f.clave],
  }))

  // ⚠ El inicio efectivo sale de la RPC (en "todo el historial" es el dato más antiguo),
  // y se compara como DÍA AR, no como instante.
  const empiezaAntesDelRegistro =
    datos.desde !== null && formatFechaAR(datos.desde, 'yyyy-MM-dd') < INICIO_REGISTRO_ESTADOS
  const fechaRegistro = formatFechaAR(parseFechaHoraAR(`${INICIO_REGISTRO_ESTADOS}T12:00`), 'dd/MM/yyyy')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Qué pasó con los turnos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ListaBarras filas={filas} total={datos.turnos.total} />
        <p className="text-sm text-muted-foreground">
          Reprogramados: {datos.turnos.reprogramados}{' '}
          {datos.turnos.reprogramados === 1 ? 'turno' : 'turnos'} de este período se{' '}
          {datos.turnos.reprogramados === 1 ? 'movió' : 'movieron'} a otro día.
        </p>
        {empiezaAntesDelRegistro && (
          <p className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
            Los ausentes y cancelados se registran desde el {fechaRegistro}. Antes, los turnos
            se borraban.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
