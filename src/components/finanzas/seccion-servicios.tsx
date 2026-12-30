import { createClient } from '@/lib/supabase/server'
import { ServiciosLista } from '@/components/finanzas/servicios-lista'
import type { Servicio } from '@/types'

interface SeccionServiciosProps {
  tenantMedicoId: string
  esMedico: boolean
}

/**
 * Pestaña Servicios de `/finanzas`: lo que se cobra y a qué precio. La página ya
 * comprobó el acceso (médico, o uno de los dos permisos de Finanzas: lo mismo
 * que pide `servicios_select`).
 */
export async function SeccionServicios({ tenantMedicoId, esMedico }: SeccionServiciosProps) {
  const supabase = await createClient()

  // Por nombre; los inactivos al final los ordena el componente (es presentación).
  const { data, error } = await supabase
    .from('servicios')
    .select('id, medico_id, nombre, precio, activo, created_at, updated_at')
    .eq('medico_id', tenantMedicoId)
    .order('nombre', { ascending: true })
    .overrideTypes<Servicio[], { merge: false }>()

  if (error) {
    console.error('[SeccionServicios] Error cargando servicios:', error)
  }

  // `numeric` llega como número JSON; el `Number()` es una red por si alguna
  // configuración de PostgREST lo entregara como texto.
  const servicios = (data ?? []).map((s) => ({ ...s, precio: Number(s.precio) }))

  return <ServiciosLista servicios={servicios} esMedico={esMedico} errorCarga={!!error} />
}
