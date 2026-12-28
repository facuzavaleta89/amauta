'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Asistente, Matricula, PermisosAsistente } from '@/types/roles'
import { PERMISOS_DEFAULT } from '@/types/roles'

const TIPOS_VALIDOS = ['MP', 'MN', 'ME'] as const

/**
 * Mensaje de un error desconocido: cubre un `Error` real y el objeto PLANO de PostgREST.
 *
 * ⚠ NO usar `err instanceof Error` en este archivo. Cada `try` termina en `if (error) throw error`,
 * y ese `error` viene del destructuring de supabase-js SIN `.throwOnError()`: en ese camino la
 * librería devuelve `JSON.parse(body)` —un objeto plano—, no una instancia de `PostgrestError`.
 * El tipo DECLARADO sí extiende `Error`, así que un `instanceof` compilaría sin una queja y
 * fallaría en silencio en runtime, mandando todo error de base al mensaje genérico.
 * Por eso el chequeo es por forma (duck-typing sobre `.message`), no por prototipo.
 */
function mensajeDeError(e: unknown): string | null {
  if (e instanceof Error) return e.message
  if (typeof e === 'object' && e !== null && 'message' in e) {
    const m = (e as { message: unknown }).message
    if (typeof m === 'string') return m
  }
  return null
}

// ─────────────────────────────────────────────────────────────
// Actualizar datos básicos (Nombre, DNI, Matrículas y Título)
// ─────────────────────────────────────────────────────────────
// ⚠ El `dni` va SIN condicionar por rol: lo cargan médicos y asistentes por igual
// (es un dato de la persona, no de la identidad de ejercicio). Contrastar con
// `matriculas` y `titulo`, que el formulario manda solo si es médico.
export async function actualizarPerfil(
  fullName: string,
  matriculas?: Matricula[],
  titulo?: string | null,
  dni?: string | null
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'No autenticado.' }

    // Validar nombre
    const cleanedName = fullName.trim()
    if (cleanedName.length < 3) {
      return { error: 'El nombre debe tener al menos 3 caracteres.' }
    }
    if (cleanedName.length > 100) {
      return { error: 'El nombre no puede tener más de 100 caracteres.' }
    }
    if (!/^[a-zA-ZÁÉÍÓÚÜÑñ\s'\-\.]+$/.test(cleanedName)) {
      return { error: 'El nombre contiene caracteres no válidos.' }
    }

    // Validar matrículas
    const cleanedMatriculas: Matricula[] = []
    if (matriculas && matriculas.length > 0) {
      if (matriculas.length > 5) {
        return { error: 'Se permiten como máximo 5 matrículas.' }
      }
      for (const m of matriculas) {
        if (!TIPOS_VALIDOS.includes(m.tipo)) {
          return { error: `Tipo de matrícula inválido: ${m.tipo}. Use MP, MN o ME.` }
        }
        const num = m.numero.trim()
        if (!num) {
          return { error: 'El número de matrícula no puede estar vacío.' }
        }
        if (num.length > 15) {
          return { error: 'El número de matrícula no puede superar los 15 caracteres.' }
        }
        if (!/^[a-zA-Z0-9\-\/\.]+$/.test(num)) {
          return { error: 'El número de matrícula contiene caracteres no válidos.' }
        }
        cleanedMatriculas.push({ tipo: m.tipo, numero: num })
      }
    }

    // Validar título
    const cleanedTitulo = titulo?.trim() || null
    if (cleanedTitulo && cleanedTitulo.length > 30) {
      return { error: 'El título no puede superar los 30 caracteres.' }
    }

    // Validar DNI (OPCIONAL — migración 044).
    // Vacío o solo espacios ⇒ NULL, no cadena vacía: la columna es nullable y tiene
    // UNIQUE, y varias cadenas vacías SÍ colisionarían entre sí (los NULL no).
    // Mismo criterio que `paciente.schema.ts` (7-8 dígitos, solo números) y un mensaje
    // distinto por tipo de falla. ⚠ El chequeo de formato va PRIMERO: con las longitudes
    // adelante, un 'abcd' respondería "debe tener al menos 7 dígitos", que despista.
    const dniTrim = dni?.trim() || ''
    let cleanedDni: string | null = null
    if (dniTrim) {
      if (!/^\d+$/.test(dniTrim)) {
        return { error: 'El DNI solo debe contener números.' }
      }
      if (dniTrim.length < 7) {
        return { error: 'El DNI debe tener al menos 7 dígitos.' }
      }
      if (dniTrim.length > 8) {
        return { error: 'El DNI no puede tener más de 8 dígitos.' }
      }
      cleanedDni = dniTrim
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: cleanedName,
        matriculas: cleanedMatriculas,
        titulo: cleanedTitulo,
        dni: cleanedDni,
      })
      .eq('id', user.id)

    if (error) {
      // ⚠ 23505 = unique_violation. `profiles_dni_key` (migración 044) es la PRIMERA
      // constraint de unicidad que esta action puede violar; la otra de la tabla es
      // `profiles_pkey`, y un UPDATE no toca el `id`, así que un 23505 acá solo puede
      // ser el DNI. Sin este intercepto el error caía al `catch`, y `mensajeDeError`
      // devuelve el texto CRUDO de Postgres —que el formulario muestra tal cual en un
      // toast—: el usuario leería 'duplicate key value violates unique constraint
      // "profiles_dni_key"'. Mismo criterio que POST /api/pacientes y PATCH
      // /api/pacientes/[id].
      // ⚠ Se chequea por FORMA (acceso a `.code`), nunca con `instanceof`: este `error`
      // es el objeto PLANO de supabase-js, no una instancia de Error. Ver el JSDoc de
      // `mensajeDeError` arriba.
      if (error.code === '23505') {
        return { error: 'Ese DNI ya está registrado en otra cuenta.' }
      }
      throw error
    }

    revalidatePath('/perfil')
    return { error: null }
  } catch (err) {
    console.error('[actualizarPerfil]', err)
    return { error: mensajeDeError(err) || 'Error al actualizar el perfil.' }
  }
}

// ─────────────────────────────────────────────────────────────
// Guardar firma digital (como base64 string)
// ─────────────────────────────────────────────────────────────
export async function guardarFirma(
  base64Image: string | null
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'No autenticado.' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role !== 'medico') {
      return { error: 'Solo los médicos pueden tener una firma digital registrada.' }
    }

    if (base64Image) {
      if (base64Image.length > 700000) {
        return { error: 'La firma es demasiado pesada (máximo 500 KB).' }
      }
      if (!/^data:image\/(png|jpeg|jpg|svg\+xml);base64,/.test(base64Image)) {
        return { error: 'Formato de imagen inválido (solo PNG, JPG o SVG en base64).' }
      }
    }

    const { error } = await supabase
      .from('profiles')
      .update({ firma_url: base64Image })
      .eq('id', user.id)

    if (error) throw error

    revalidatePath('/perfil')
    return { error: null }
  } catch (err) {
    console.error('[guardarFirma]', err)
    return { error: mensajeDeError(err) || 'Error al guardar la firma.' }
  }
}

// ─────────────────────────────────────────────────────────────
// Guardar logo / sello institucional (como base64 string)
// ─────────────────────────────────────────────────────────────
export async function guardarLogo(
  base64Image: string | null
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'No autenticado.' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role !== 'medico') {
      return { error: 'Solo los médicos pueden registrar un logo institucional.' }
    }

    if (base64Image) {
      if (base64Image.length > 1400000) {
        return { error: 'El logo es demasiado pesado (máximo 1 MB).' }
      }
      if (!/^data:image\/(png|jpeg|jpg|svg\+xml|webp);base64,/.test(base64Image)) {
        return { error: 'Formato de imagen inválido (solo PNG, JPG, SVG o WebP en base64).' }
      }
    }

    const { error } = await supabase
      .from('profiles')
      .update({ logo_url: base64Image })
      .eq('id', user.id)

    if (error) throw error

    revalidatePath('/perfil')
    return { error: null }
  } catch (err) {
    console.error('[guardarLogo]', err)
    return { error: mensajeDeError(err) || 'Error al guardar el logo.' }
  }
}

// ─────────────────────────────────────────────────────────────
// Obtener lista de asistentes vinculados (para médicos)
// ─────────────────────────────────────────────────────────────
export async function obtenerAsistentes(): Promise<{
  data: Asistente[] | null
  error: string | null
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { data: null, error: 'No autenticado.' }

    const { data: asistentes, error } = await supabase
      .from('profiles')
      .select(`
        id, full_name, created_at,
        ver_pacientes, editar_pacientes,
        ver_historia_clinica, crear_consultas, finalizar_consultas,
        ver_turnos, gestionar_turnos,
        ver_pedidos, crear_pedidos,
        ver_certificados, crear_certificados,
        acceso_mensajeria,
        registrar_cobros, ver_finanzas
      `)
      .eq('role', 'asistente')
      .eq('medico_id', user.id)
      .order('full_name')

    if (error) throw error
    if (!asistentes?.length) return { data: [], error: null }

    const admin = createAdminClient()
    const enriched = await Promise.all(
      asistentes.map(async (a) => {
        const { data: authData } = await admin.auth.admin.getUserById(a.id)
        return {
          id: a.id,
          full_name: a.full_name,
          email: authData?.user?.email ?? 'Sin email',
          created_at: a.created_at,
          permisos: {
            ver_pacientes:        a.ver_pacientes        ?? PERMISOS_DEFAULT.ver_pacientes,
            editar_pacientes:     a.editar_pacientes     ?? PERMISOS_DEFAULT.editar_pacientes,
            ver_historia_clinica: a.ver_historia_clinica ?? PERMISOS_DEFAULT.ver_historia_clinica,
            crear_consultas:      a.crear_consultas      ?? PERMISOS_DEFAULT.crear_consultas,
            finalizar_consultas:  a.finalizar_consultas  ?? PERMISOS_DEFAULT.finalizar_consultas,
            ver_turnos:           a.ver_turnos           ?? PERMISOS_DEFAULT.ver_turnos,
            gestionar_turnos:     a.gestionar_turnos     ?? PERMISOS_DEFAULT.gestionar_turnos,
            ver_pedidos:          a.ver_pedidos          ?? PERMISOS_DEFAULT.ver_pedidos,
            crear_pedidos:        a.crear_pedidos        ?? PERMISOS_DEFAULT.crear_pedidos,
            ver_certificados:     a.ver_certificados     ?? PERMISOS_DEFAULT.ver_certificados,
            crear_certificados:   a.crear_certificados   ?? PERMISOS_DEFAULT.crear_certificados,
            acceso_mensajeria:    a.acceso_mensajeria    ?? PERMISOS_DEFAULT.acceso_mensajeria,
            registrar_cobros:     a.registrar_cobros     ?? PERMISOS_DEFAULT.registrar_cobros,
            ver_finanzas:         a.ver_finanzas         ?? PERMISOS_DEFAULT.ver_finanzas,
          } satisfies PermisosAsistente,
        }
      })
    )

    return { data: enriched, error: null }
  } catch (err) {
    console.error('[obtenerAsistentes]', err)
    return { data: null, error: mensajeDeError(err) || 'Error al obtener asistentes.' }
  }
}

// ─────────────────────────────────────────────────────────────
// Actualizar TODOS los permisos de un asistente (operación atómica)
// El médico envía el objeto completo de 14 permisos de una vez.
// ─────────────────────────────────────────────────────────────
export async function actualizarPermisosAsistente(
  asistenteId: string,
  permisos: PermisosAsistente
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'No autenticado.' }

    // Verificar que el médico es dueño del asistente
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role !== 'medico') {
      return { error: 'Solo un médico puede modificar permisos de asistentes.' }
    }

    const { data: asistente } = await supabase
      .from('profiles')
      .select('medico_id')
      .eq('id', asistenteId)
      .single()

    if (!asistente || asistente.medico_id !== user.id) {
      return { error: 'No tenés permisos sobre este asistente.' }
    }

    // Validar que todos los valores son booleanos
    const camposPermitidos: (keyof PermisosAsistente)[] = [
      'ver_pacientes', 'editar_pacientes',
      'ver_historia_clinica', 'crear_consultas', 'finalizar_consultas',
      'ver_turnos', 'gestionar_turnos',
      'ver_pedidos', 'crear_pedidos',
      'ver_certificados', 'crear_certificados',
      'acceso_mensajeria',
      'registrar_cobros', 'ver_finanzas',
    ]

    const updatePayload: Record<string, boolean> = {}
    for (const campo of camposPermitidos) {
      const valor = permisos[campo]
      if (typeof valor !== 'boolean') {
        return { error: `El valor de '${campo}' debe ser booleano.` }
      }
      updatePayload[campo] = valor
    }

    // Usar admin client para actualizar el perfil del asistente
    // (RLS no permite al médico actualizar el perfil ajeno)
    const admin = createAdminClient()
    const { error } = await admin
      .from('profiles')
      .update(updatePayload)
      .eq('id', asistenteId)

    if (error) throw error

    revalidatePath('/perfil')
    return { error: null }
  } catch (err) {
    console.error('[actualizarPermisosAsistente]', err)
    return { error: mensajeDeError(err) || 'Error al actualizar permisos del asistente.' }
  }
}

// ─────────────────────────────────────────────────────────────
// Desvincular un asistente
// ─────────────────────────────────────────────────────────────
export async function desvincularAsistente(
  asistenteId: string
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'No autenticado.' }

    const { data: asistente } = await supabase
      .from('profiles')
      .select('medico_id')
      .eq('id', asistenteId)
      .single()

    if (!asistente || asistente.medico_id !== user.id) {
      return { error: 'No tenés permisos para desvincular a este asistente.' }
    }

    const admin = createAdminClient()
    const { error } = await admin
      .from('profiles')
      .update({ medico_id: null })
      .eq('id', asistenteId)

    if (error) throw error

    revalidatePath('/perfil')
    return { error: null }
  } catch (err) {
    console.error('[desvincularAsistente]', err)
    return { error: mensajeDeError(err) || 'Error al desvincular asistente.' }
  }
}
