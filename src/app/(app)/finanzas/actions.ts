'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { tenantDeProfile } from '@/lib/auth/tenant'
import { mensajeErrorFinanzas, mensajeSinPermisoFinanzas, MENSAJE_FINANZAS } from '@/lib/finanzas/errores'
import { resolverObraSocial, type ConObraSocial } from '@/lib/pacientes/obra-social'
import { cobroSchema, motivoAnulacionSchema } from '@/lib/validations/cobro.schema'
import { uuidSchema } from '@/lib/validations/shared'
import { hoyAR } from '@/lib/utils/format-date'
import type { CobroFormInput, DatosParaCobro, ServicioParaCobro, UserRole } from '@/types'

// ============================================================================
// Acciones de servidor de los cobros (`/finanzas`, el turnero y la ficha).
// ----------------------------------------------------------------------------
// Todas con el cliente de SESIÓN, nunca el admin: la plata se escribe solo por
// las funciones de la base de la migración 053 (`registrar_cobro`,
// `anular_cobro`), que hacen ellas mismas todos los chequeos —sesión,
// consultorio, permisos, paciente, servicio, turno, importes, fecha— y
// rechazan con una clave estable que `lib/finanzas/errores.ts` traduce.
//
// Los chequeos de acá son comodidad: validan la forma para no llamar a la base
// con basura y dan mensajes claros. La que decide es la base.
//
// Convención de retorno del proyecto: `{ error: string | null }`.
// ============================================================================

const RUTA_CAJA = '/finanzas'

type Resultado = { error: string | null }

/** Fila de `profiles` que necesita `datosParaCobro`: rol, tenant y tres permisos. */
interface ProfileCobro {
  role: UserRole
  medico_id: string | null
  registrar_cobros: boolean
  ver_pacientes: boolean
  ver_finanzas: boolean
}

/** Proyección del paciente para el formulario de cobro. */
type PacienteParaCobro = ConObraSocial & {
  id: string
  nombre_completo: string
  archivado_at: string | null
}

/**
 * Lo que necesita el formulario de cobro de un paciente: su nombre, si está
 * archivado, su obra social (o `null` = particular), los servicios ACTIVOS del
 * consultorio, el día de hoy y si el usuario puede elegir la fecha.
 *
 * Hacen falta el rol y tres permisos a la vez, así que el profile se lee UNA vez
 * y el tenant sale de `tenantDeProfile` (el caso que describe el encabezado de
 * `lib/auth/tenant.ts`), en vez de pedirle a `resolverAcceso` una segunda
 * lectura de la misma fila.
 */
export async function datosParaCobro(
  pacienteId: string
): Promise<{ data: DatosParaCobro; error: null } | { data: null; error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: MENSAJE_FINANZAS['finanzas.no_autenticado'] }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, medico_id, registrar_cobros, ver_pacientes, ver_finanzas')
    .eq('id', user.id)
    .single<ProfileCobro>()

  const tenant = tenantDeProfile(profile, user.id)
  if (!profile || !tenant) {
    return { data: null, error: MENSAJE_FINANZAS['finanzas.sin_consultorio'] }
  }

  const esMedico = profile.role === 'medico'
  // Mismo criterio que `registrar_cobro`: los dos permisos. Fail-closed (`!!`).
  if (!esMedico && !(!!profile.registrar_cobros && !!profile.ver_pacientes)) {
    return { data: null, error: mensajeSinPermisoFinanzas('registrar') }
  }

  if (!uuidSchema.safeParse(pacienteId).success) {
    return { data: null, error: MENSAJE_FINANZAS['finanzas.paciente_no_encontrado'] }
  }

  // Con RLS: si la fila no vuelve, o no existe en el consultorio o falta el permiso
  // de ver pacientes. Se dicen las dos cosas.
  const { data: paciente, error: errorPaciente } = await supabase
    .from('pacientes')
    .select('id, nombre_completo, archivado_at, obra_social_otro, obras_sociales ( nombre )')
    .eq('id', pacienteId)
    .eq('creado_por', tenant)
    .maybeSingle<PacienteParaCobro>()

  if (errorPaciente) {
    console.error('[finanzas] datosParaCobro: error leyendo el paciente:', errorPaciente)
    return { data: null, error: 'No se pudieron cargar los datos del paciente. Intentá de nuevo.' }
  }
  if (!paciente) {
    return {
      data: null,
      error: 'No se encontró el paciente. Para cobrarle hace falta poder verlo: revisá el permiso «Ver pacientes».',
    }
  }

  // Los servicios ACTIVOS: uno inactivo se conserva, pero no se ofrece (regla 18).
  const { data: servicios, error: errorServicios } = await supabase
    .from('servicios')
    .select('id, nombre, precio')
    .eq('medico_id', tenant)
    .eq('activo', true)
    .order('nombre', { ascending: true })
    .overrideTypes<ServicioParaCobro[], { merge: false }>()

  if (errorServicios) {
    console.error('[finanzas] datosParaCobro: error leyendo servicios:', errorServicios)
    return { data: null, error: 'No se pudieron cargar los servicios. Intentá de nuevo.' }
  }

  return {
    data: {
      paciente: {
        id: paciente.id,
        nombre_completo: paciente.nombre_completo,
        archivado: paciente.archivado_at !== null,
        financiador_nombre: resolverObraSocial(paciente),
      },
      // `numeric` llega como número JSON; `Number()` es la misma red que en servicios.
      servicios: (servicios ?? []).map((s) => ({ ...s, precio: Number(s.precio) })),
      hoy: hoyAR(),
      puede_elegir_fecha: esMedico || !!profile.ver_finanzas,
      es_medico: esMedico,
    },
    error: null,
  }
}

/**
 * Registra un cobro (el cargo y su cobro, juntos o ninguno) con la RPC
 * `registrar_cobro`. Se le pasan SIEMPRE las 11 claves, con `null` donde no
 * aplica: la función no tiene valores por defecto y PostgREST la resuelve por
 * los nombres de los parámetros.
 */
export async function registrarCobro(input: CobroFormInput): Promise<Resultado> {
  const parsed = cobroSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const c = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('registrar_cobro', {
    p_paciente_id: c.paciente_id,
    p_servicio_id: c.servicio_id,
    p_concepto: c.servicio_id === null ? c.concepto : null,
    p_importe_paciente: c.importe_paciente,
    p_con_obra_social: c.con_financiador,
    p_importe_financiador: c.con_financiador ? c.importe_financiador : null,
    p_medio_pago: c.medio_pago,
    p_fecha: c.fecha,
    p_turno_id: c.turno_id,
    p_nro_comprobante: c.nro_comprobante,
    p_notas: c.notas,
  })
  if (error) return { error: mensajeErrorFinanzas(error, 'registrar') }

  revalidatePath(RUTA_CAJA)
  return { error: null }
}

/** Anula un cobro (y su cargo) con la RPC `anular_cobro`. Nada se borra. */
export async function anularCobro(cobroId: string, motivo: string): Promise<Resultado> {
  if (!uuidSchema.safeParse(cobroId).success) {
    return { error: MENSAJE_FINANZAS['finanzas.cobro_no_encontrado'] }
  }
  const parsedMotivo = motivoAnulacionSchema.safeParse(motivo)
  if (!parsedMotivo.success) return { error: parsedMotivo.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase.rpc('anular_cobro', {
    p_cobro_id: cobroId,
    p_motivo: parsedMotivo.data,
  })
  if (error) return { error: mensajeErrorFinanzas(error, 'anular') }

  revalidatePath(RUTA_CAJA)
  return { error: null }
}

/**
 * ¿El turno ya tiene un cobro vigente? Solo sí o no (RPC `turno_tiene_cobro`,
 * que existe porque quien solo registra no ve los cobros de días anteriores).
 *
 * Ante un error devuelve `false` y lo deja en el log: el turnero ofrecería
 * "Cobrar", y la base impide igual el doble cobro (`finanzas.turno_ya_cobrado`).
 */
export async function turnoTieneCobro(turnoId: string): Promise<boolean> {
  if (!uuidSchema.safeParse(turnoId).success) return false

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('turno_tiene_cobro', { p_turno_id: turnoId })
  if (error) {
    console.error('[finanzas] turnoTieneCobro falló:', error.code, error.message)
    return false
  }
  return data === true
}
