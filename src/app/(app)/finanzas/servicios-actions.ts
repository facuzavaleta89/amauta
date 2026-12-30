'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { resolverAcceso } from '@/lib/auth/tenant'
import { uuidSchema } from '@/lib/validations/shared'
import { servicioSchema } from '@/lib/validations/servicio.schema'
import type { ServicioFormInput } from '@/types'

// ============================================================================
// Acciones de servidor de la pestaña Servicios de `/finanzas`.
// ----------------------------------------------------------------------------
// Escriben con el cliente de SESIÓN: la que decide es la RLS de `servicios`
// (migración 052), que deja crear, editar y borrar solo al médico, sobre lo
// suyo. El chequeo de rol de acá es defensa en profundidad y sirve para
// responder un mensaje claro en vez del error crudo de la base (nota 24: el
// chequeo del endpoint pide lo mismo que la RLS).
//
// Convención de retorno del proyecto: `{ error: string | null }`.
// ============================================================================

const RUTA = '/finanzas'

const SOLO_TITULAR = 'Solo el titular del consultorio puede modificar los servicios.'
const NO_ENCONTRADO = 'No se encontró el servicio. Recargá la página.'
const NOMBRE_REPETIDO = 'Ya hay un servicio con ese nombre en el consultorio.'
// La FK `cargos.servicio_id` (migración 053, ON DELETE RESTRICT) rechaza con 23503
// el borrado de un servicio que ya se usó en un cobro.
const TIENE_COBROS = 'No se puede eliminar porque tiene cobros asociados; desactivalo.'

type Resultado = { error: string | null }

/**
 * Código de error de Postgres de un error de supabase-js. Por FORMA, nunca con
 * `instanceof`: el error que devuelve supabase-js es un objeto plano (ver
 * CLAUDE.md → convenciones, `catch`).
 */
function codigoDeError(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code
    if (typeof code === 'string') return code
  }
  return null
}

/** Traduce los errores esperables de la base a un texto para el usuario. */
function mensajeDeErrorBase(error: unknown, contexto: string): string {
  const code = codigoDeError(error)
  if (code === '23505') return NOMBRE_REPETIDO
  if (code === '23503') return TIENE_COBROS
  if (code === '42501') return SOLO_TITULAR
  // CHECK de la tabla: el schema ya lo filtra, así que acá no debería llegar.
  if (code === '23514') return 'Los datos del servicio no son válidos.'
  console.error(`[servicios] ${contexto}`, error)
  return 'No se pudo guardar el cambio. Intentá de nuevo.'
}

/**
 * Usuario actual, solo si es el médico titular. El tenant del médico es su
 * propio id. Se pide con `resolverAcceso` y los dos permisos de la sección
 * para usar el mismo canon que la página; para el médico el permiso no se mira.
 */
async function titularActual(): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; medicoId: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'No autenticado.' }

  const acceso = await resolverAcceso(supabase, user.id, ['registrar_cobros', 'ver_finanzas'])
  if (!acceso.ok || acceso.role !== 'medico') return { ok: false, error: SOLO_TITULAR }

  return { ok: true, supabase, medicoId: acceso.tenantMedicoId }
}

export async function crearServicio(input: ServicioFormInput): Promise<Resultado> {
  const titular = await titularActual()
  if (!titular.ok) return { error: titular.error }

  const parsed = servicioSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await titular.supabase.from('servicios').insert({
    medico_id: titular.medicoId,
    nombre: parsed.data.nombre,
    precio: parsed.data.precio,
  })
  if (error) return { error: mensajeDeErrorBase(error, 'crear') }

  revalidatePath(RUTA)
  return { error: null }
}

export async function actualizarServicio(
  id: string,
  input: ServicioFormInput
): Promise<Resultado> {
  const titular = await titularActual()
  if (!titular.ok) return { error: titular.error }

  if (!uuidSchema.safeParse(id).success) return { error: NO_ENCONTRADO }
  const parsed = servicioSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  // Guarda de "0 filas" (la lección de la 033): un UPDATE que la RLS filtra no
  // da error, afecta 0 filas.
  const { data, error } = await titular.supabase
    .from('servicios')
    .update({ nombre: parsed.data.nombre, precio: parsed.data.precio })
    .eq('id', id)
    .eq('medico_id', titular.medicoId)
    .select('id')
  if (error) return { error: mensajeDeErrorBase(error, 'actualizar') }
  if (!data?.length) return { error: NO_ENCONTRADO }

  revalidatePath(RUTA)
  return { error: null }
}

export async function cambiarEstadoServicio(id: string, activo: boolean): Promise<Resultado> {
  const titular = await titularActual()
  if (!titular.ok) return { error: titular.error }

  if (!uuidSchema.safeParse(id).success) return { error: NO_ENCONTRADO }
  if (typeof activo !== 'boolean') return { error: 'Estado inválido.' }

  const { data, error } = await titular.supabase
    .from('servicios')
    .update({ activo })
    .eq('id', id)
    .eq('medico_id', titular.medicoId)
    .select('id')
  if (error) return { error: mensajeDeErrorBase(error, 'cambiar estado') }
  if (!data?.length) return { error: NO_ENCONTRADO }

  revalidatePath(RUTA)
  return { error: null }
}

export async function eliminarServicio(id: string): Promise<Resultado> {
  const titular = await titularActual()
  if (!titular.ok) return { error: titular.error }

  if (!uuidSchema.safeParse(id).success) return { error: NO_ENCONTRADO }

  const { data, error } = await titular.supabase
    .from('servicios')
    .delete()
    .eq('id', id)
    .eq('medico_id', titular.medicoId)
    .select('id')
  if (error) return { error: mensajeDeErrorBase(error, 'eliminar') }
  if (!data?.length) return { error: NO_ENCONTRADO }

  revalidatePath(RUTA)
  return { error: null }
}
