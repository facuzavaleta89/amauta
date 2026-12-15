import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { describirRango, type PeriodoResuelto } from '@/lib/estadisticas/periodo'
import { estadisticasConsultorioSchema } from '@/lib/validations/estadisticas.schema'
import type { EstadisticasConsultorio, Granularidad } from '@/types'
import { EstadisticasTarjetas } from './estadisticas-tarjetas'
import { PacientesResumen } from './pacientes-resumen'
import { TurnosChart } from './turnos-chart'
import { TurnosResultados } from './turnos-resultados'

type Supabase = Awaited<ReturnType<typeof createClient>>

/**
 * Llama a la RPC y valida la respuesta. Devuelve `null` ante cualquier falla —RPC
 * inexistente (migración sin aplicar), error de base o respuesta con otra forma— y la
 * deja logueada en el servidor. Nunca lanza: la página muestra un aviso en su lugar.
 */
async function cargar(
  supabase: Supabase,
  desde: string | null,
  hasta: string,
  granularidad: Granularidad,
  contexto: string
): Promise<EstadisticasConsultorio | null> {
  const { data, error } = await supabase.rpc('estadisticas_consultorio', {
    p_desde: desde,
    p_hasta: hasta,
    p_granularidad: granularidad,
  })

  if (error) {
    console.error(`[estadisticas] RPC falló (${contexto}):`, error.code, error.message)
    return null
  }

  const parsed = estadisticasConsultorioSchema.safeParse(data)
  if (!parsed.success) {
    console.error(`[estadisticas] respuesta con forma inesperada (${contexto}):`, parsed.error.issues)
    return null
  }
  return parsed.data
}

function Aviso({ texto }: { texto: string }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">{texto}</CardContent>
    </Card>
  )
}

/**
 * Cuerpo de /estadisticas. Server Component asíncrono: va dentro de un `<Suspense>` con
 * `key` por período, así que cada cambio de período vuelve a mostrar el skeleton.
 */
export async function EstadisticasContenido({ periodo }: { periodo: PeriodoResuelto }) {
  const supabase = await createClient()

  // El anterior se pide por MES: de él solo se leen totales, y así su serie es mínima.
  const [datos, anterior] = await Promise.all([
    cargar(supabase, periodo.desde, periodo.hasta, periodo.granularidad, 'período'),
    periodo.anterior
      ? cargar(supabase, periodo.anterior.desde, periodo.anterior.hasta, 'mes', 'período anterior')
      : Promise.resolve(null),
  ])

  if (!datos) return <Aviso texto="No se pudieron cargar las estadísticas." />

  if (datos.turnos.total === 0 && datos.consultas.total === 0) {
    return (
      <Aviso texto="No hay turnos médicos ni consultas finalizadas en este período. Probá con otro período." />
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <EstadisticasTarjetas datos={datos} anterior={anterior} />
        {periodo.anterior && anterior && (
          <p className="text-xs text-muted-foreground">
            Período anterior: {describirRango(periodo.anterior.desdeDia, periodo.anterior.hastaDia)}.
          </p>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Turnos y consultas</CardTitle>
        </CardHeader>
        <CardContent>
          <TurnosChart
            serie={datos.serie}
            granularidad={datos.granularidad}
            totalTurnos={datos.turnos.total}
            totalConsultas={datos.consultas.total}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TurnosResultados datos={datos} />
        <PacientesResumen datos={datos} />
      </div>
    </div>
  )
}
