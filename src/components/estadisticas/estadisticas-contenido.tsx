import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PeriodoResuelto } from '@/lib/estadisticas/periodo'
import { describirRango } from '@/lib/utils/dias-calendario'
import { estadisticasConsultorioSchema } from '@/lib/validations/estadisticas.schema'
import type { EstadisticasConsultorio, Granularidad } from '@/types'
import { BloqueVisible, SinBloquesVisibles } from './bloque-visible'
import { EstadisticasTarjetas } from './estadisticas-tarjetas'
import { PacientesResumen } from './pacientes-resumen'
import { TurnosChart } from './turnos-chart'
import { TurnosResultados } from './turnos-resultados'

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Texto solo-impresión de la card del gráfico: el selector de agrupación no se imprime. */
const AGRUPADO_POR: Record<Granularidad, string> = {
  dia: 'Por día',
  semana: 'Por semana',
  mes: 'Por mes',
}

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

  // Los avisos de arriba (error, sin datos) no dependen de "Personalizar": se ven siempre.
  return (
    <div className="space-y-6">
      <BloqueVisible id="resumen">
        <div className="space-y-2">
          <EstadisticasTarjetas datos={datos} anterior={anterior} />
          {periodo.anterior && anterior && (
            <p className="text-xs text-muted-foreground">
              Período anterior: {describirRango(periodo.anterior.desdeDia, periodo.anterior.hastaDia)}.
            </p>
          )}
        </div>
      </BloqueVisible>

      <BloqueVisible id="evolucion">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Turnos y consultas</CardTitle>
            <p className="hidden text-sm text-muted-foreground print:block">
              {AGRUPADO_POR[datos.granularidad]}
            </p>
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
      </BloqueVisible>

      {/* ⚠ `BloqueVisible` no agrega elementos: los hijos directos de la grilla son las
          cards. Si queda una sola, ocupa las dos columnas (`only:`); si no queda ninguna,
          la grilla se oculta (`empty:`) y no deja un hueco en el `space-y`. */}
      <div className="grid grid-cols-1 gap-4 empty:hidden lg:grid-cols-2 lg:*:only:col-span-2">
        <BloqueVisible id="turnos">
          <TurnosResultados datos={datos} />
        </BloqueVisible>
        <BloqueVisible id="pacientes">
          <PacientesResumen datos={datos} />
        </BloqueVisible>
      </div>

      <SinBloquesVisibles />
    </div>
  )
}
