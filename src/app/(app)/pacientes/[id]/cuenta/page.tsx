import { createClient } from '@/lib/supabase/server'
import { tenantDeProfile } from '@/lib/auth/tenant'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { AlertCircle, CheckCircle2, Info, Receipt } from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import { BotonCobrar } from '@/components/finanzas/cobro-dialog'
import { CuentaAtenciones } from '@/components/finanzas/cuenta-atenciones'
import { mensajeErrorFinanzas } from '@/lib/finanzas/errores'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { hoyAR } from '@/lib/utils/format-date'
import { cuentaPacienteSchema } from '@/lib/validations/cuenta.schema'
import type { CuentaPaciente } from '@/types'

interface Props {
  params: Promise<{ id: string }>
}

export const metadata: Metadata = {
  title: 'Cuenta',
}

interface PerfilCuenta {
  role: string | null
  medico_id: string | null
  ver_pacientes: boolean | null
  registrar_cobros: boolean | null
  ver_finanzas: boolean | null
}

/**
 * La cuenta de un paciente: lo que debe, sus atenciones y los pagos de cada una
 * (`cuenta_paciente`, migración 055).
 *
 * Entra el médico, o el asistente con "Ver pacientes" y además "Registrar
 * cobros" o "Ver finanzas": lo mismo que exige la función. Con solo "Registrar
 * cobros" la base devuelve el alcance 'pendiente' (lo que se debe y lo de hoy).
 *
 * Los chequeos de esta página deciden qué se OFRECE; lo que se ve y lo que se
 * puede hacer lo deciden las funciones de la base.
 */
export default async function CuentaPacientePage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Una sola lectura del perfil: hace falta más de un permiso, con "y" y "o"
  // mezclados, que `resolverAcceso` no expresa. Mismo orden que el canon
  // (nota técnica 24): perfil → permiso → tenant.
  const { data: perfil } = await supabase
    .from('profiles')
    .select('role, medico_id, ver_pacientes, registrar_cobros, ver_finanzas')
    .eq('id', user.id)
    .single<PerfilCuenta>()
  if (!perfil) redirect('/login')

  const esMedico = perfil.role === 'medico'
  const puedeRegistrar = esMedico || (!!perfil.registrar_cobros && !!perfil.ver_pacientes)
  const puedeVer =
    esMedico || (!!perfil.ver_pacientes && (!!perfil.registrar_cobros || !!perfil.ver_finanzas))
  if (!puedeVer) redirect('/sin-acceso')

  const tenantMedicoId = tenantDeProfile(perfil, user.id)
  if (!tenantMedicoId) redirect('/dashboard')

  // ⚠ El tenant de `pacientes` es `creado_por`, no `medico_id`. Defensa en
  // profundidad: la RLS ya lo exige.
  const { data: paciente, error: pacienteError } = await supabase
    .from('pacientes')
    .select('id, nombre_completo, archivado_at')
    .eq('id', id)
    .eq('creado_por', tenantMedicoId)
    .single<{ id: string; nombre_completo: string; archivado_at: string | null }>()
  if (pacienteError || !paciente) notFound()

  const { data, error } = await supabase.rpc('cuenta_paciente', { p_paciente_id: id })

  let cuenta: CuentaPaciente | null = null
  let errorCuenta: string | null = null
  if (error) {
    errorCuenta = mensajeErrorFinanzas(error, 'cuenta')
  } else {
    const parsed = cuentaPacienteSchema.safeParse(data)
    if (parsed.success) {
      cuenta = parsed.data
    } else {
      console.error('[finanzas] cuenta_paciente con forma inesperada:', parsed.error.issues)
      errorCuenta = mensajeErrorFinanzas(null, 'cuenta')
    }
  }

  const archivado = paciente.archivado_at !== null

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Cuenta"
        description={paciente.nombre_completo}
        backHref={`/pacientes/${id}`}
      >
        {puedeRegistrar && !archivado && (
          // La deuda ya se ve en esta página: el aviso del formulario va sin "Ver cuenta".
          <BotonCobrar pacienteId={id} variant="default" enlaceCuenta={false} />
        )}
      </PageHeader>

      {errorCuenta ? (
        <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p className="text-sm text-warning-strong">{errorCuenta}</p>
        </div>
      ) : cuenta ? (
        <>
          {/* ── Saldo ─────────────────────────────────────────────── */}
          {cuenta.saldo > 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-warning" aria-hidden />
              <div>
                <p className="text-lg font-semibold tabular-nums text-warning-strong">
                  Debe {formatMoneda(cuenta.saldo)}
                </p>
                <p className="text-xs text-warning-strong">
                  {cuenta.pendientes === 1
                    ? '1 atención sin pagar del todo'
                    : `${cuenta.pendientes} atenciones sin pagar del todo`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-success/20 bg-success/10 px-4 py-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden />
              <p className="text-lg font-semibold text-success-strong">Al día</p>
            </div>
          )}

          {cuenta.alcance === 'pendiente' && (
            <p className="flex gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Se muestra solo lo que debe y lo registrado hoy. El historial completo de la cuenta
              necesita el permiso de ver finanzas.
            </p>
          )}

          {archivado && (
            <p className="flex gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              El paciente está archivado: no se le registran atenciones nuevas, pero se pueden
              cobrar las que debe.
            </p>
          )}

          {/* ── Atenciones ───────────────────────────────────────── */}
          <section className="space-y-3" aria-labelledby="cuenta-atenciones-titulo">
            <h2 id="cuenta-atenciones-titulo" className="text-sm font-semibold text-foreground">
              Atenciones
            </h2>
            {cuenta.atenciones.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-4 py-12">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                  <Receipt className="h-7 w-7 text-muted-foreground" aria-hidden />
                </div>
                <p className="text-center text-sm text-muted-foreground">
                  {cuenta.alcance === 'pendiente'
                    ? 'No debe nada y no tiene atenciones registradas hoy.'
                    : 'Todavía no tiene atenciones registradas.'}
                </p>
              </div>
            ) : (
              <CuentaAtenciones
                pacienteId={id}
                atenciones={cuenta.atenciones}
                hoy={hoyAR()}
                usuarioId={user.id}
                esMedico={esMedico}
                puedeRegistrar={puedeRegistrar}
              />
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
