import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AlertCircle, Wallet } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { resolverAcceso } from '@/lib/auth/tenant'
import PageHeader from '@/components/shared/page-header'
import { BotonCobrar } from '@/components/finanzas/cobro-dialog'
import { CajaMovimientos } from '@/components/finanzas/caja-movimientos'
import { CajaNavegacionDias } from '@/components/finanzas/caja-navegacion-dias'
import { CajaTotales } from '@/components/finanzas/caja-totales'
import { FinanzasNav } from '@/components/finanzas/finanzas-nav'
import { mensajeErrorFinanzas } from '@/lib/finanzas/errores'
import { diaLargo } from '@/lib/utils/dias-calendario'
import { hoyAR } from '@/lib/utils/format-date'
import { cajaDelDiaSchema } from '@/lib/validations/caja.schema'
import { esDiaDeCajaValido } from '@/lib/validations/cobro.schema'
import { primerParametro, type ParametrosUrl } from '@/lib/validations/shared'
import type { CajaDelDia } from '@/types'

export const metadata: Metadata = {
  title: 'Caja',
}

interface CajaPageProps {
  searchParams: Promise<ParametrosUrl>
}

/** Permisos de un asistente que la página necesita además del acceso. */
interface PermisosCaja {
  ver_pacientes: boolean
  registrar_cobros: boolean
  ver_finanzas: boolean
}

/**
 * La caja de un día: los cobros, con sus totales sumados en la base.
 *
 * Los chequeos de esta página deciden qué se OFRECE; quien decide qué se ve y
 * qué se puede hacer es la base (RLS de `cobros`/`cargos` y las funciones de la
 * migración 053).
 */
export default async function CajaPage({ searchParams }: CajaPageProps) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Alcanza con uno de los dos permisos: lo mismo que pide `caja_del_dia`.
  const acceso = await resolverAcceso(supabase, user.id, ['registrar_cobros', 'ver_finanzas'])
  if (!acceso.ok) {
    if (acceso.motivo === 'sin-permiso') redirect('/sin-acceso')
    if (acceso.motivo === 'sin-tenant') redirect('/dashboard')
    redirect('/login')
  }
  const esMedico = acceso.role === 'medico'

  // El médico tiene todo. Para un asistente hacen falta tres permisos más, que
  // `resolverAcceso` no devuelve: se leen aparte, solo en ese caso.
  let permisos: PermisosCaja = { ver_pacientes: true, registrar_cobros: true, ver_finanzas: true }
  if (!esMedico) {
    const { data } = await supabase
      .from('profiles')
      .select('ver_pacientes, registrar_cobros, ver_finanzas')
      .eq('id', user.id)
      .single<PermisosCaja>()
    permisos = {
      ver_pacientes: !!data?.ver_pacientes,
      registrar_cobros: !!data?.registrar_cobros,
      ver_finanzas: !!data?.ver_finanzas,
    }
  }

  const puedeVerOtrosDias = esMedico || permisos.ver_finanzas
  // Mismo criterio que `registrar_cobro`: los dos permisos.
  const puedeRegistrar = esMedico || (permisos.registrar_cobros && permisos.ver_pacientes)

  // ── Día: `?fecha=` solo para quien puede ver otros días, y validado ─────────
  const hoy = hoyAR()
  const pedido = primerParametro((await searchParams).fecha) ?? ''
  const fecha = puedeVerOtrosDias && esDiaDeCajaValido(pedido, hoy) ? pedido : hoy
  const esHoy = fecha === hoy

  // `null` = hoy, que lo resuelve la base: así no hay desfase si el día cambia
  // entre el reloj de este servidor y el de la base.
  const { data, error } = await supabase.rpc('caja_del_dia', { p_fecha: esHoy ? null : fecha })

  let caja: CajaDelDia | null = null
  let errorCaja: string | null = null
  if (error) {
    errorCaja = mensajeErrorFinanzas(error, 'caja')
  } else {
    const parsed = cajaDelDiaSchema.safeParse(data)
    if (parsed.success) {
      caja = parsed.data
    } else {
      console.error('[finanzas] caja_del_dia con forma inesperada:', parsed.error.issues)
      errorCaja = mensajeErrorFinanzas(null, 'caja')
    }
  }

  const fechaInicialCobro = esHoy ? null : fecha
  const botonRegistrar = puedeRegistrar ? (
    <BotonCobrar etiqueta="Registrar cobro" variant="default" fechaInicial={fechaInicialCobro} />
  ) : null

  return (
    <div className="space-y-6">
      <PageHeader title="Caja" description={esHoy ? `Hoy, ${diaLargo(fecha)}` : diaLargo(fecha)}>
        {botonRegistrar}
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FinanzasNav activa="caja" />
        {/* `key`: tras navegar, el selector vuelve a mostrar el día real. */}
        {puedeVerOtrosDias && <CajaNavegacionDias key={fecha} fecha={fecha} hoy={hoy} />}
      </div>

      {errorCaja ? (
        <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p className="text-sm text-warning-strong">{errorCaja}</p>
        </div>
      ) : caja && caja.movimientos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-4 py-16">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <Wallet className="h-7 w-7 text-muted-foreground" aria-hidden />
          </div>
          <p className="text-center text-sm text-muted-foreground">
            {esHoy ? 'Todavía no se registraron cobros hoy.' : 'No hay cobros registrados ese día.'}
          </p>
          {botonRegistrar && <div className="mt-4">{botonRegistrar}</div>}
        </div>
      ) : caja ? (
        <>
          <CajaTotales caja={caja} />
          <section className="space-y-3" aria-labelledby="caja-movimientos-titulo">
            <h2 id="caja-movimientos-titulo" className="text-sm font-semibold text-foreground">
              Movimientos
            </h2>
            <CajaMovimientos
              movimientos={caja.movimientos}
              fecha={caja.fecha}
              hoy={hoy}
              usuarioId={user.id}
              esMedico={esMedico}
              puedeRegistrar={esMedico || permisos.registrar_cobros}
            />
          </section>
        </>
      ) : null}
    </div>
  )
}
