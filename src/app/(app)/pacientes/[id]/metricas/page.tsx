import { createClient } from '@/lib/supabase/server'
import { resolverAcceso } from '@/lib/auth/tenant'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { FileText } from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MetricaGrafico } from '@/components/pacientes/metricas/metrica-grafico'
import { MetricaResumen } from '@/components/pacientes/metricas/metrica-resumen'
import { MetricaSelector } from '@/components/pacientes/metricas/metrica-selector'
import { MetricaTabla } from '@/components/pacientes/metricas/metrica-tabla'
import { CATALOGO_PARAMETROS } from '@/lib/parametros/catalogo'
import {
  columnasConsulta,
  medicionesDesdeConsultas,
  type FilaConsultaMediciones,
} from '@/lib/parametros/mediciones'
import {
  agruparPorModulo,
  armarMetricas,
  medicionesDeMetrica,
  metricasConDatos,
  resolverMetrica,
} from '@/lib/parametros/metricas'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ metrica?: string | string[] }>
}

export const metadata: Metadata = {
  title: 'Métricas',
}

/**
 * Evolución de los parámetros clínicos de un paciente, a partir de sus consultas
 * FINALIZADAS.
 *
 * ⚠ La página no sabe qué parámetros existen ni de dónde salen: recorre el catálogo
 * (`lib/parametros/`) y trabaja con mediciones. El catálogo se pasa como argumento a las
 * funciones de métricas; el día que haya uno por profesional, se cambia acá cuál se pasa.
 */
export default async function MetricasPage({ params, searchParams }: Props) {
  const { id } = await params
  const { metrica: metricaParam } = await searchParams
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  // Mismo guard y mismos redirects que estudios/ e historia/: los valores son parte de la HC.
  const acceso = await resolverAcceso(supabase, user.id, 'ver_historia_clinica')
  if (!acceso.ok) {
    if (acceso.motivo === 'sin-permiso') redirect('/sin-acceso')
    if (acceso.motivo === 'sin-tenant') redirect('/dashboard')
    redirect('/login')
  }
  const tenantMedicoId = acceso.tenantMedicoId

  // ⚠ El tenant de `pacientes` es `creado_por`, no `medico_id` (ver historia/page.tsx).
  // Defensa en profundidad: la RLS ya lo exige.
  const { data: paciente, error: pacienteError } = await supabase
    .from('pacientes')
    .select('id, nombre_completo')
    .eq('id', id)
    .eq('creado_por', tenantMedicoId)
    .single<{ id: string; nombre_completo: string }>()

  if (pacienteError || !paciente) notFound()

  const catalogo = CATALOGO_PARAMETROS

  // Solo finalizadas: un borrador es provisorio (regla de negocio 1). Las columnas las
  // decide el catálogo; la página no las nombra.
  const { data: filas, error: consultasError } = await supabase
    .from('consultas')
    .select(columnasConsulta(catalogo.parametros).join(', '))
    .eq('paciente_id', id)
    .eq('medico_id', tenantMedicoId)
    .eq('estado', 'finalizada')
    .order('fecha_hora', { ascending: true })
    .overrideTypes<FilaConsultaMediciones[], { merge: false }>()

  if (consultasError) {
    console.error('[metricas] Error al leer consultas:', consultasError.message)
  }

  const mediciones = medicionesDesdeConsultas(filas ?? [], catalogo.parametros)
  const conDatos = metricasConDatos(armarMetricas(catalogo), mediciones)
  const idPedido = Array.isArray(metricaParam) ? metricaParam[0] : metricaParam
  const metrica = resolverMetrica(conDatos, idPedido)
  const deLaMetrica = metrica ? medicionesDeMetrica(mediciones, metrica) : []

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Métricas"
        description={`Evolución de ${paciente.nombre_completo}`}
        backHref={`/pacientes/${id}`}
      >
        <Button asChild variant="outline" className="gap-2">
          <Link href={`/pacientes/${id}/historia`}>
            <FileText className="h-4 w-4" />
            Historia clínica
          </Link>
        </Button>
      </PageHeader>

      {consultasError ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No se pudieron cargar las métricas.
          </CardContent>
        </Card>
      ) : !metrica ? (
        <Card>
          <CardContent className="space-y-1 py-10 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Todavía no hay valores cargados.</p>
            <p>
              Los valores se cargan en las consultas de la historia clínica. Cuentan las
              consultas finalizadas.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <MetricaSelector grupos={agruparPorModulo(conDatos, catalogo)} seleccionada={metrica.id} />

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">{metrica.etiqueta}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <MetricaResumen metrica={metrica} mediciones={deLaMetrica} />
              {deLaMetrica.length >= 2 ? (
                <MetricaGrafico metrica={metrica} mediciones={deLaMetrica} />
              ) : (
                <p className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                  Hacen falta al menos dos registros para ver la evolución.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Registros</CardTitle>
            </CardHeader>
            <CardContent>
              <MetricaTabla metrica={metrica} mediciones={deLaMetrica} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
