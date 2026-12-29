import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolverAcceso } from '@/lib/auth/tenant'
import PageHeader from '@/components/shared/page-header'
import { ServiciosLista } from '@/components/finanzas/servicios-lista'
import { FinanzasNav } from '@/components/finanzas/finanzas-nav'
import type { Servicio } from '@/types'

export const metadata: Metadata = {
  title: 'Servicios y aranceles',
}

export default async function ServiciosPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Alcanza con uno de los dos permisos: es lo mismo que pide `servicios_select`.
  const acceso = await resolverAcceso(supabase, user.id, ['registrar_cobros', 'ver_finanzas'])
  if (!acceso.ok) {
    if (acceso.motivo === 'sin-permiso') redirect('/sin-acceso')
    if (acceso.motivo === 'sin-tenant') redirect('/dashboard')
    redirect('/login')
  }
  const esMedico = acceso.role === 'medico'

  // Por nombre; los inactivos al final los ordena el componente (es presentación).
  const { data, error } = await supabase
    .from('servicios')
    .select('id, medico_id, nombre, precio, activo, created_at, updated_at')
    .eq('medico_id', acceso.tenantMedicoId)
    .order('nombre', { ascending: true })
    .overrideTypes<Servicio[], { merge: false }>()

  if (error) {
    console.error('[ServiciosPage] Error cargando servicios:', error)
  }

  // `numeric` llega como número JSON; el `Number()` es una red por si alguna
  // configuración de PostgREST lo entregara como texto.
  const servicios = (data ?? []).map((s) => ({ ...s, precio: Number(s.precio) }))

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Servicios y aranceles"
        description={
          esMedico
            ? 'Lo que cobrás en el consultorio y a qué precio.'
            : 'Lo que se cobra en el consultorio y a qué precio.'
        }
      />
      <FinanzasNav activa="servicios" />
      <ServiciosLista servicios={servicios} esMedico={esMedico} errorCarga={!!error} />
    </div>
  )
}
