import Link from 'next/link'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { mensajeErrorFinanzas } from '@/lib/finanzas/errores'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { diaCorto } from '@/lib/utils/dias-calendario'
import { deudasConsultorioSchema } from '@/lib/validations/deudas.schema'
import type { DeudaPaciente, DeudasConsultorio } from '@/types'

/** "3 atenciones · la más vieja, del 01/12/2026", o "1 atención · del 01/12/2026". */
function resumenAtenciones(d: DeudaPaciente): string {
  return d.atenciones === 1
    ? `1 atención · del ${diaCorto(d.desde)}`
    : `${d.atenciones} atenciones · la más vieja, del ${diaCorto(d.desde)}`
}

/**
 * Pestaña Deudas de `/finanzas`: quién debe y cuánto, de cualquier fecha
 * (`deudas_consultorio`, migración 055). La página ya comprobó que quien la pide
 * es el médico o tiene "Ver finanzas": lo mismo que exige la función.
 *
 * Los totales y los saldos vienen calculados de la base; acá solo se formatean.
 * Ordenado de mayor a menor deuda (lo ordena la base).
 */
export async function SeccionDeudas() {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('deudas_consultorio')

  let deudas: DeudasConsultorio | null = null
  let errorDeudas: string | null = null
  if (error) {
    errorDeudas = mensajeErrorFinanzas(error, 'deudas')
  } else {
    const parsed = deudasConsultorioSchema.safeParse(data)
    if (parsed.success) {
      deudas = parsed.data
    } else {
      console.error('[finanzas] deudas_consultorio con forma inesperada:', parsed.error.issues)
      errorDeudas = mensajeErrorFinanzas(null, 'deudas')
    }
  }

  if (errorDeudas) {
    return (
      <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
        <p className="text-sm text-warning-strong">{errorDeudas}</p>
      </div>
    )
  }

  if (!deudas) return null

  if (deudas.pacientes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-4 py-16">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <CheckCircle2 className="h-7 w-7 text-success" aria-hidden />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          Ningún paciente debe nada. Las atenciones que queden sin pagar van a aparecer acá.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">Total pendiente</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-warning-strong">
            {formatMoneda(deudas.total)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">Pacientes que deben</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{deudas.cantidad}</p>
        </div>
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {deudas.pacientes.map((d) => (
          <li key={d.paciente_id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              {d.paciente_nombre ? (
                <Link
                  href={`/pacientes/${d.paciente_id}/cuenta`}
                  className="block truncate text-sm font-medium text-foreground hover:underline"
                >
                  {d.paciente_nombre}
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
              <p className="text-xs text-muted-foreground">{resumenAtenciones(d)}</p>
            </div>
            <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
              {formatMoneda(d.saldo)}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}
