import { CalendarDays, Repeat, Users, type LucideIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ESTADO_STYLES } from '@/constants/turno-estados'
import {
  ausentismo,
  conteoAusentismo,
  formatPorcentaje,
  reatencion,
} from '@/lib/estadisticas/metricas'
import type { EstadisticasConsultorio } from '@/types'

interface Tarjeta {
  titulo: string
  valor: string
  detalle: string
  anterior: string | null
  icono: LucideIcon
  color: string
  fondo: string
}

/** "N ausentes de M turnos ya pasados", con singular y plural; sin base, otro texto. */
function detalleAusentismo(datos: EstadisticasConsultorio): string {
  const { ausentes, pasados } = conteoAusentismo(datos)
  if (pasados === 0) return 'Sin turnos pasados en el período'
  return (
    `${ausentes} ${ausentes === 1 ? 'ausente' : 'ausentes'} de ` +
    `${pasados} ${pasados === 1 ? 'turno ya pasado' : 'turnos ya pasados'}`
  )
}

interface EstadisticasTarjetasProps {
  datos: EstadisticasConsultorio
  /** `null` cuando no hay período anterior (todo el historial) o no se pudo cargar. */
  anterior: EstadisticasConsultorio | null
}

/**
 * Las cuatro tarjetas de números. Misma grilla que `dashboard/stats-cards.tsx`.
 *
 * ⚠ Sin flechas ni variaciones porcentuales a propósito: con números chicos (un consultorio
 * unipersonal) un "+100%" puede ser pasar de 1 a 2. Se muestra el valor anterior y que lo
 * lea el médico.
 */
export function EstadisticasTarjetas({ datos, anterior }: EstadisticasTarjetasProps) {
  const tarjetas: Tarjeta[] = [
    {
      titulo: 'Turnos',
      valor: String(datos.turnos.total),
      detalle: 'Turnos médicos agendados',
      anterior: anterior ? String(anterior.turnos.total) : null,
      icono: CalendarDays,
      color: 'text-primary',
      fondo: 'bg-primary/10',
    },
    {
      titulo: 'Pacientes atendidos',
      valor: String(datos.pacientes.atendidos),
      detalle: `en ${datos.consultas.total} ${datos.consultas.total === 1 ? 'consulta' : 'consultas'}`,
      anterior: anterior ? String(anterior.pacientes.atendidos) : null,
      icono: Users,
      color: 'text-chart-2',
      fondo: 'bg-chart-2/10',
    },
    {
      titulo: 'Reatención',
      valor: formatPorcentaje(reatencion(datos)),
      detalle: 'Atendidos más de una vez',
      anterior: anterior ? formatPorcentaje(reatencion(anterior)) : null,
      icono: Repeat,
      color: 'text-chart-3',
      fondo: 'bg-chart-3/10',
    },
    {
      titulo: 'Ausentismo',
      valor: formatPorcentaje(ausentismo(datos)),
      detalle: detalleAusentismo(datos),
      anterior: anterior ? formatPorcentaje(ausentismo(anterior)) : null,
      icono: ESTADO_STYLES.ausente.icon,
      color: 'text-muted-foreground',
      fondo: 'bg-muted',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {tarjetas.map((t) => {
        const Icono = t.icono
        return (
          <Card key={t.titulo} className="border-border/60 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t.titulo}</CardTitle>
              <div className={`p-2 rounded-lg ${t.fondo}`}>
                <Icono className={`h-4 w-4 ${t.color}`} aria-hidden />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground tabular-nums">{t.valor}</p>
              <p className="text-xs text-muted-foreground mt-1">{t.detalle}</p>
              {t.anterior !== null && (
                <p className="text-xs text-muted-foreground mt-2 tabular-nums">
                  Período anterior: {t.anterior}
                </p>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
