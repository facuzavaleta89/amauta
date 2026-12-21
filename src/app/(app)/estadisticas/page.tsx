import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PageHeader from '@/components/shared/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { EstadisticasAcciones } from '@/components/estadisticas/estadisticas-acciones'
import { EstadisticasContenido } from '@/components/estadisticas/estadisticas-contenido'
import { PeriodoSelector } from '@/components/estadisticas/periodo-selector'
import { resolverPeriodo, type SearchParamsEstadisticas } from '@/lib/estadisticas/periodo'
import { describirRango } from '@/lib/utils/dias-calendario'
import { formatFechaAR } from '@/lib/utils/format-date'

export const metadata: Metadata = {
  title: 'Estadísticas',
}

interface EstadisticasPageProps {
  searchParams: Promise<SearchParamsEstadisticas>
}

function EstadisticasSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  )
}

export default async function EstadisticasPage({ searchParams }: EstadisticasPageProps) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single<{ role: string; full_name: string | null }>()

  // Solo el médico titular. La RPC lo vuelve a exigir en la base (42501).
  if (profile?.role !== 'medico') {
    redirect('/dashboard')
  }

  const periodo = resolverPeriodo(await searchParams)
  const clave = [periodo.clave, periodo.desdeDia ?? 'todo', periodo.hastaDia, periodo.granularidad].join('|')

  // Línea solo-impresión. El día es el del RENDER, en zona AR (`formatFechaAR`).
  const impreso = `Impreso el ${formatFechaAR(new Date(), 'dd/MM/yyyy')}`
  const lineaImpresion = [profile.full_name?.trim(), impreso].filter(Boolean).join(' · ')

  return (
    // ⚠ `data-pagina-imprimible`: con este atributo en la página, las reglas de impresión
    // de `globals.css` liberan el armazón (alto fijo y overflow) y ocultan sidebar y header.
    // Las páginas que no lo llevan imprimen igual que siempre.
    <div className="space-y-6" data-pagina-imprimible>
      <PageHeader
        title="Estadísticas"
        description={describirRango(periodo.desdeDia, periodo.hastaDia)}
      >
        <EstadisticasAcciones />
      </PageHeader>

      <p className="hidden text-sm text-muted-foreground print:block">{lineaImpresion}</p>

      <PeriodoSelector
        periodo={periodo.clave}
        desdeDia={periodo.desdeDia}
        hastaDia={periodo.hastaDia}
        granularidad={periodo.granularidad}
        granularidadesPermitidas={periodo.granularidadesPermitidas}
      />

      <Suspense key={clave} fallback={<EstadisticasSkeleton />}>
        <EstadisticasContenido periodo={periodo} />
      </Suspense>
    </div>
  )
}
