'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { tenantDeProfile } from '@/lib/auth/tenant'
import { mensajeErrorFinanzas, mensajeSinPermisoFinanzas, MENSAJE_FINANZAS } from '@/lib/finanzas/errores'
import { resolverObraSocial, type ConObraSocial } from '@/lib/pacientes/obra-social'
import {
  cargoSchema,
  motivoAnulacionSchema,
  pagaAlgoAhora,
  pagoSchema,
} from '@/lib/validations/cobro.schema'
import {
  cuentaPacienteSchema,
  estadoCobroTurnoSchema,
  resumenCuentaSchema,
} from '@/lib/validations/cuenta.schema'
import { uuidSchema } from '@/lib/validations/shared'
import { hoyAR } from '@/lib/utils/format-date'
import type {
  CargoFormInput,
  DatosParaCobro,
  DatosParaPago,
  EstadoCobroTurno,
  PagoFormInput,
  ServicioParaCobro,
  UserRole,
} from '@/types'

// ============================================================================
// Acciones de servidor de Finanzas: atenciones, pagos y anulaciones (`/finanzas`,
// la cuenta del paciente, el turnero y la ficha).
// ----------------------------------------------------------------------------
// Todas con el cliente de SESIÓN, nunca el admin. La plata se escribe solo por
// las funciones de la base (migración 055: `registrar_cargo`, `registrar_pago`,
// `anular_cobro`, `anular_cargo`), que hacen ellas mismas todos los chequeos
// —sesión, consultorio, permisos, paciente, servicio, turno, importes, fecha—
// y rechazan con una clave estable que `lib/finanzas/errores.ts` traduce. Y se
// lee por funciones (`cuenta_paciente`, `estado_cobro_turno`): las tablas solo
// las lee directo quien tiene "Ver finanzas".
//
// Vocabulario: "atención" para el usuario, CARGO en el código; un COBRO es un pago.
//
// Los chequeos de acá son comodidad: validan la forma para no llamar a la base
// con basura y dan mensajes claros. La que decide es la base.
//
// Convención de retorno del proyecto: `{ error: string | null }`.
// ============================================================================

type Resultado = { error: string | null }

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Fila de `profiles` que necesitan las acciones que arman un formulario. */
interface ProfileFinanzas {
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
 * Las rutas que muestran plata: `/finanzas` (caja y deudas, que son pestañas
 * de la misma ruta) y la cuenta del paciente. Se revalidan tras cualquier
 * escritura; revalidar `/finanzas` vale para cualquier `?seccion=` o `?fecha=`.
 */
function revalidarFinanzas(pacienteId: string | null) {
  revalidatePath('/finanzas')
  if (pacienteId) revalidatePath(`/pacientes/${pacienteId}/cuenta`)
}

/** Id de paciente para revalidar: si no es un uuid, no se revalida su cuenta. */
const pacienteParaRevalidar = (id: string | null | undefined) =>
  id && uuidSchema.safeParse(id).success ? id : null

/**
 * Lee el profile UNA vez (rol, tenant y los tres permisos de Finanzas) y exige
 * lo mismo que `registrar_cargo` / `registrar_pago`: el médico, o "Registrar
 * cobros" y "Ver pacientes". Fail-closed (`!!`).
 */
async function perfilQueRegistra(
  supabase: Supabase,
  accion: 'registrar' | 'pagar'
): Promise<
  | { ok: true; tenant: string; esMedico: boolean; puedeElegirFecha: boolean }
  | { ok: false; error: string }
> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: MENSAJE_FINANZAS['finanzas.no_autenticado'] }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, medico_id, registrar_cobros, ver_pacientes, ver_finanzas')
    .eq('id', user.id)
    .single<ProfileFinanzas>()

  const tenant = tenantDeProfile(profile, user.id)
  if (!profile || !tenant) return { ok: false, error: MENSAJE_FINANZAS['finanzas.sin_consultorio'] }

  const esMedico = profile.role === 'medico'
  if (!esMedico && !(!!profile.registrar_cobros && !!profile.ver_pacientes)) {
    return { ok: false, error: mensajeSinPermisoFinanzas(accion) }
  }
  return { ok: true, tenant, esMedico, puedeElegirFecha: esMedico || !!profile.ver_finanzas }
}

/**
 * Lo que necesita el formulario de cobro de un paciente: su nombre, si está
 * archivado, su obra social (o `null` = particular), los servicios ACTIVOS del
 * consultorio, el día de hoy, si el usuario puede elegir la fecha y lo que el
 * paciente ya debe (de `cuenta_paciente`, para el aviso de deuda anterior).
 */
export async function datosParaCobro(
  pacienteId: string
): Promise<{ data: DatosParaCobro; error: null } | { data: null; error: string }> {
  const supabase = await createClient()
  const perfil = await perfilQueRegistra(supabase, 'registrar')
  if (!perfil.ok) return { data: null, error: perfil.error }
  const { tenant } = perfil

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

  // Los servicios ACTIVOS (uno inactivo se conserva, pero no se ofrece: regla 18) y lo
  // que ya debe, en paralelo.
  const [serviciosRes, cuentaRes] = await Promise.all([
    supabase
      .from('servicios')
      .select('id, nombre, precio')
      .eq('medico_id', tenant)
      .eq('activo', true)
      .order('nombre', { ascending: true })
      .overrideTypes<ServicioParaCobro[], { merge: false }>(),
    supabase.rpc('cuenta_paciente', { p_paciente_id: pacienteId }),
  ])

  if (serviciosRes.error) {
    console.error('[finanzas] datosParaCobro: error leyendo servicios:', serviciosRes.error)
    return { data: null, error: 'No se pudieron cargar los servicios. Intentá de nuevo.' }
  }

  // La deuda es un aviso: si no se puede leer, el formulario se usa igual, sin él.
  let deuda: DatosParaCobro['deuda'] = null
  if (cuentaRes.error) {
    console.error('[finanzas] datosParaCobro: cuenta_paciente falló:', cuentaRes.error.code, cuentaRes.error.message)
  } else {
    const resumen = resumenCuentaSchema.safeParse(cuentaRes.data)
    if (resumen.success) deuda = resumen.data
    else console.error('[finanzas] datosParaCobro: cuenta_paciente con forma inesperada:', resumen.error.issues)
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
      servicios: (serviciosRes.data ?? []).map((s) => ({ ...s, precio: Number(s.precio) })),
      hoy: hoyAR(),
      puede_elegir_fecha: perfil.puedeElegirFecha,
      es_medico: perfil.esMedico,
      deuda,
    },
    error: null,
  }
}

/**
 * Registra una atención y, si el paciente paga algo ahora, su cobro, con la RPC
 * `registrar_cargo`. Reemplaza a la vieja `registrar_cobro` (11 parámetros), que
 * la migración 055 deja solo por compatibilidad.
 *
 * Se le pasan SIEMPRE las 12 claves, con `null` donde no aplica: la función no
 * tiene valores por defecto y PostgREST la resuelve por los nombres.
 * · `p_importe_pagado`: `null` = todo; un número = una parte; 0 = nada.
 * · `p_medio_pago`: solo si paga algo ahora.
 */
export async function registrarCargo(input: CargoFormInput): Promise<Resultado> {
  const parsed = cargoSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const c = parsed.data

  const pagaAlgo = pagaAlgoAhora(c.importe_paciente, c.modo_pago)
  const importePagado =
    c.importe_paciente === 0 || c.modo_pago === 'todo'
      ? null
      : c.modo_pago === 'nada'
        ? 0
        : c.importe_pagado

  const supabase = await createClient()
  const { error } = await supabase.rpc('registrar_cargo', {
    p_paciente_id: c.paciente_id,
    p_servicio_id: c.servicio_id,
    p_concepto: c.servicio_id === null ? c.concepto : null,
    p_importe_paciente: c.importe_paciente,
    p_importe_pagado: importePagado,
    p_con_obra_social: c.con_financiador,
    p_importe_financiador: c.con_financiador ? c.importe_financiador : null,
    p_medio_pago: pagaAlgo ? c.medio_pago : null,
    p_fecha: c.fecha,
    p_turno_id: c.turno_id,
    p_nro_comprobante: c.nro_comprobante,
    p_notas: c.notas,
  })
  if (error) return { error: mensajeErrorFinanzas(error, 'registrar') }

  revalidarFinanzas(c.paciente_id)
  return { error: null }
}

/**
 * Lo que necesita el formulario de pago de una atención pendiente: la atención
 * (concepto, fecha y lo que debe, recién leídos de `cuenta_paciente`), hoy y si
 * el usuario puede elegir la fecha.
 *
 * Se lee la cuenta en vez de recibir los datos de quien abre el formulario para
 * que el saldo sea el de AHORA (otro usuario pudo haber cobrado mientras tanto)
 * y para que el turnero, que solo conoce el id de la atención, use el mismo
 * camino. `cuenta_paciente` trae lo que debe aun con el alcance más chico.
 */
export async function datosParaPago(
  pacienteId: string,
  cargoId: string
): Promise<{ data: DatosParaPago; error: null } | { data: null; error: string }> {
  const supabase = await createClient()
  const perfil = await perfilQueRegistra(supabase, 'pagar')
  if (!perfil.ok) return { data: null, error: perfil.error }

  if (!uuidSchema.safeParse(pacienteId).success || !uuidSchema.safeParse(cargoId).success) {
    return { data: null, error: MENSAJE_FINANZAS['finanzas.cargo_no_encontrado'] }
  }

  const { data, error } = await supabase.rpc('cuenta_paciente', { p_paciente_id: pacienteId })
  if (error) return { data: null, error: mensajeErrorFinanzas(error, 'pagar') }

  const cuenta = cuentaPacienteSchema.safeParse(data)
  if (!cuenta.success) {
    console.error('[finanzas] datosParaPago: cuenta_paciente con forma inesperada:', cuenta.error.issues)
    return { data: null, error: mensajeErrorFinanzas(null, 'pagar') }
  }

  const atencion = cuenta.data.atenciones.find((a) => a.cargo_id === cargoId)
  if (!atencion || atencion.estado === 'anulada') {
    return {
      data: null,
      error: atencion
        ? MENSAJE_FINANZAS['finanzas.cargo_ya_anulado']
        : MENSAJE_FINANZAS['finanzas.cargo_no_encontrado'],
    }
  }
  if (atencion.saldo <= 0) return { data: null, error: MENSAJE_FINANZAS['finanzas.cargo_sin_saldo'] }

  return {
    data: {
      atencion: {
        cargo_id: atencion.cargo_id,
        paciente_id: pacienteId,
        fecha: atencion.fecha,
        concepto: atencion.concepto,
        importe_paciente: atencion.importe_paciente,
        pagado: atencion.pagado,
        saldo: atencion.saldo,
      },
      hoy: hoyAR(),
      puede_elegir_fecha: perfil.puedeElegirFecha,
    },
    error: null,
  }
}

/** Registra un pago de una atención pendiente con la RPC `registrar_pago`. */
export async function registrarPago(input: PagoFormInput): Promise<Resultado> {
  const parsed = pagoSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const p = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('registrar_pago', {
    p_cargo_id: p.cargo_id,
    p_importe: p.importe,
    p_medio_pago: p.medio_pago,
    p_fecha: p.fecha,
  })
  if (error) return { error: mensajeErrorFinanzas(error, 'pagar') }

  revalidarFinanzas(p.paciente_id)
  return { error: null }
}

/**
 * Anula un cobro (un pago) con la RPC `anular_cobro`. Si la atención nació con
 * ese pago y no le queda otro, la base la anula también; si era el pago de una
 * deuda, la deuda vuelve a figurar. Nada se borra.
 *
 * `pacienteId` es solo para revalidar su cuenta.
 */
export async function anularCobro(
  cobroId: string,
  motivo: string,
  pacienteId: string | null
): Promise<Resultado> {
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

  revalidarFinanzas(pacienteParaRevalidar(pacienteId))
  return { error: null }
}

/**
 * Anula una atención SIN pagos vigentes con la RPC `anular_cargo`.
 * `pacienteId` es solo para revalidar su cuenta.
 */
export async function anularCargo(
  cargoId: string,
  motivo: string,
  pacienteId: string | null
): Promise<Resultado> {
  if (!uuidSchema.safeParse(cargoId).success) {
    return { error: MENSAJE_FINANZAS['finanzas.cargo_no_encontrado'] }
  }
  const parsedMotivo = motivoAnulacionSchema.safeParse(motivo)
  if (!parsedMotivo.success) return { error: parsedMotivo.error.issues[0].message }

  const supabase = await createClient()
  const { error } = await supabase.rpc('anular_cargo', {
    p_cargo_id: cargoId,
    p_motivo: parsedMotivo.data,
  })
  if (error) return { error: mensajeErrorFinanzas(error, 'anular_atencion') }

  revalidarFinanzas(pacienteParaRevalidar(pacienteId))
  return { error: null }
}

/**
 * Cómo está cobrado un turno (RPC `estado_cobro_turno`, que corre como el dueño
 * porque quien solo registra no ve las tablas).
 *
 * · `{ ok: true, estado: null }`: la base dice que quien pregunta no puede saberlo.
 * · `{ ok: false }`: no se pudo preguntar (red, forma inesperada). Queda en el log.
 */
export async function estadoCobroTurno(
  turnoId: string
): Promise<{ ok: true; estado: EstadoCobroTurno | null } | { ok: false }> {
  if (!uuidSchema.safeParse(turnoId).success) return { ok: false }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('estado_cobro_turno', { p_turno_id: turnoId })
  if (error) {
    console.error('[finanzas] estadoCobroTurno falló:', error.code, error.message)
    return { ok: false }
  }
  const parsed = estadoCobroTurnoSchema.safeParse(data)
  if (!parsed.success) {
    console.error('[finanzas] estado_cobro_turno con forma inesperada:', parsed.error.issues)
    return { ok: false }
  }
  return { ok: true, estado: parsed.data }
}
