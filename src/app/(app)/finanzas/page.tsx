import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolverAcceso } from '@/lib/auth/tenant'
import PageHeader from '@/components/shared/page-header'
import { BotonCobrar } from '@/components/finanzas/cobro-dialog'
import { CajaNavegacionDias } from '@/components/finanzas/caja-navegacion-dias'
import { FinanzasNav, type SeccionFinanzas } from '@/components/finanzas/finanzas-nav'
import { SeccionCaja } from '@/components/finanzas/seccion-caja'
import { SeccionDeudas } from '@/components/finanzas/seccion-deudas'
import { SeccionServicios } from '@/components/finanzas/seccion-servicios'
import { diaLargo } from '@/lib/utils/dias-calendario'
import { hoyAR } from '@/lib/utils/format-date'
import { esDiaDeCajaValido } from '@/lib/validations/cobro.schema'
import { primerParametro, type ParametrosUrl } from '@/lib/validations/shared'

export const metadata: Metadata = {
  title: 'Finanzas',
}

interface FinanzasPageProps {
  searchParams: Promise<ParametrosUrl>
}

/** Permisos de un asistente que la página necesita además del acceso. */
interface PermisosFinanzas {
  ver_pacientes: boolean
  registrar_cobros: boolean
  ver_finanzas: boolean
}

/** `?seccion=`: sin parámetro o con un valor desconocido, la Caja. */
function seccionDeUrl(valor: string | undefined): SeccionFinanzas {
  return valor === 'deudas' || valor === 'servicios' ? valor : 'caja'
}

/**
 * Finanzas: una sola ruta con tres pestañas (Caja / Deudas / Servicios), que
 * salen de `?seccion=`. La página resuelve el acceso y la pestaña y dibuja el
 * marco, idéntico en las tres para que nada se mueva al cambiar; el contenido
 * de cada pestaña es un componente de servidor que carga solo sus datos.
 */
export default async function FinanzasPage({ searchParams }: FinanzasPageProps) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Alcanza con uno de los dos permisos: lo mismo que piden `caja_del_dia` y
  // `servicios_select`.
  const acceso = await resolverAcceso(supabase, user.id, ['registrar_cobros', 'ver_finanzas'])
  if (!acceso.ok) {
    if (acceso.motivo === 'sin-permiso') redirect('/sin-acceso')
    if (acceso.motivo === 'sin-tenant') redirect('/dashboard')
    redirect('/login')
  }
  const esMedico = acceso.role === 'medico'

  const params = await searchParams
  const seccion = seccionDeUrl(primerParametro(params.seccion))

  // El médico tiene todo. Para un asistente, Caja y Deudas necesitan permisos
  // que `resolverAcceso` no devuelve: se leen aparte, solo en ese caso.
  let permisos: PermisosFinanzas = { ver_pacientes: true, registrar_cobros: true, ver_finanzas: true }
  if (!esMedico && seccion !== 'servicios') {
    const { data } = await supabase
      .from('profiles')
      .select('ver_pacientes, registrar_cobros, ver_finanzas')
      .eq('id', user.id)
      .single<PermisosFinanzas>()
    permisos = {
      ver_pacientes: !!data?.ver_pacientes,
      registrar_cobros: !!data?.registrar_cobros,
      ver_finanzas: !!data?.ver_finanzas,
    }
  }

  // Deudas: solo el médico o "Ver finanzas", lo mismo que `deudas_consultorio`.
  if (seccion === 'deudas' && !permisos.ver_finanzas) redirect('/sin-acceso')

  // ── Lo que cambia del marco según la pestaña, y su contenido ────────────────
  let descripcion: string
  let botonRegistrar: ReactNode = null
  let navegacionDias: ReactNode = null
  let contenido: ReactNode

  if (seccion === 'caja') {
    const puedeVerOtrosDias = esMedico || permisos.ver_finanzas
    // Mismo criterio que `registrar_cargo`: los dos permisos.
    const puedeRegistrar = esMedico || (permisos.registrar_cobros && permisos.ver_pacientes)

    // `?fecha=` solo para quien puede ver otros días, y validado.
    const hoy = hoyAR()
    const pedido = primerParametro(params.fecha) ?? ''
    const fecha = puedeVerOtrosDias && esDiaDeCajaValido(pedido, hoy) ? pedido : hoy
    const esHoy = fecha === hoy

    descripcion = esHoy ? `Hoy, ${diaLargo(fecha)}` : diaLargo(fecha)
    if (puedeRegistrar) {
      botonRegistrar = (
        <BotonCobrar etiqueta="Registrar cobro" variant="default" fechaInicial={esHoy ? null : fecha} />
      )
    }
    // `key`: tras navegar, el selector vuelve a mostrar el día real.
    if (puedeVerOtrosDias) navegacionDias = <CajaNavegacionDias key={fecha} fecha={fecha} hoy={hoy} />

    contenido = (
      <SeccionCaja
        fecha={fecha}
        hoy={hoy}
        esHoy={esHoy}
        usuarioId={user.id}
        esMedico={esMedico}
        puedeAnular={esMedico || permisos.registrar_cobros}
        puedeRegistrar={puedeRegistrar}
        botonRegistrar={botonRegistrar}
      />
    )
  } else if (seccion === 'deudas') {
    descripcion = 'Lo que deben los pacientes, de cualquier fecha.'
    contenido = <SeccionDeudas />
  } else {
    descripcion = esMedico
      ? 'Lo que cobrás en el consultorio y a qué precio.'
      : 'Lo que se cobra en el consultorio y a qué precio.'
    contenido = <SeccionServicios tenantMedicoId={acceso.tenantMedicoId} esMedico={esMedico} />
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Finanzas" description={descripcion}>
        {botonRegistrar}
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FinanzasNav activa={seccion} />
        {navegacionDias}
      </div>

      {contenido}
    </div>
  )
}
