import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { uuidSchema } from '@/lib/validations/shared'
import { resolverTenant } from '@/lib/auth/tenant'

interface RouteParams {
  params: Promise<{ id: string }>
}

// ── GET /api/certificados/[id] ────────────────────────────────

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params

    const idValidation = uuidSchema.safeParse(id)
    if (!idValidation.success) {
      return NextResponse.json({ error: 'ID de certificado inválido' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const rl = await rateLimit(request, { key: `certificados_get_one:${user.id}`, limit: 120, windowMs: 60_000 })
    if (!rl.success) return rateLimitResponse(rl.retryAfter!)

    const tenantMedicoId = await resolverTenant(supabase, user.id)
    if (!tenantMedicoId) return NextResponse.json({ error: 'Sin tenant asignado' }, { status: 403 })

    const { data, error } = await supabase
      .from('certificados')
      .select('*')
      .eq('id', id)
      .eq('firmado_por', tenantMedicoId)
      .single()

    if (error || !data) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    return NextResponse.json({ data })
  } catch (err) {
    console.error('[GET /api/certificados/[id]]', err)
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 })
  }
}

// ── Sin PATCH ─────────────────────────────────────────────────
// Un certificado emitido no se corrige: se ANULA (ver /api/certificados/[id]/anular) y se emite
// otro. Su PDF está congelado (regla de negocio 5) y quien escanea el QR tiene que
// leer lo mismo que se firmó. El handler PATCH se quitó a propósito: ninguna pantalla
// lo llamaba, y desde la migración 051 la base solo deja escribir `estado` (y solo al
// médico, para anular), así que tampoco podría funcionar.

// Los certificados no se borran: se ANULAN (ver /api/certificados/[id]/anular). La
// documentación clínica debe conservarse (Ley 26.529). El handler DELETE fue removido a propósito.
