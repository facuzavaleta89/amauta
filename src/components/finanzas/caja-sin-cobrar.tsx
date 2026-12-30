'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { PagoDialog } from './pago-dialog'
import type { AtencionSinCobrar } from '@/types'

interface Props {
  atenciones: AtencionSinCobrar[]
  /** Sumado en la base (`sin_cobrar_total`). */
  total: number
  /** El médico, o "Registrar cobros" y "Ver pacientes": puede registrar un pago. */
  puedeCobrar: boolean
}

/**
 * "Sin cobrar": las atenciones de ese día que todavía deben algo. Una fila por
 * atención: paciente, concepto, lo que debe (y sobre cuánto, si pagó una parte)
 * y "Cobrar", que abre el diálogo de pago. La página la dibuja solo si hay.
 *
 * ⚠ Los importes vienen de la base (`saldo`, `importe_paciente`): no se resta nada.
 */
export function CajaSinCobrar({ atenciones, total, puedeCobrar }: Props) {
  const [aCobrar, setACobrar] = useState<AtencionSinCobrar | null>(null)

  return (
    <section className="space-y-3" aria-labelledby="caja-sin-cobrar-titulo">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="caja-sin-cobrar-titulo" className="text-sm font-semibold text-foreground">
          Sin cobrar
        </h2>
        <p className="text-sm text-muted-foreground">
          Total:{' '}
          <span className="font-semibold tabular-nums text-warning-strong">{formatMoneda(total)}</span>
        </p>
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {atenciones.map((a) => (
          <li key={a.cargo_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-48">
              {a.paciente_nombre ? (
                <Link
                  href={`/pacientes/${a.paciente_id}/cuenta`}
                  className="text-sm font-medium text-foreground hover:underline"
                >
                  {a.paciente_nombre}
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
              <p className="truncate text-xs text-muted-foreground">{a.concepto}</p>
            </div>
            <p className="whitespace-nowrap text-right text-sm">
              <span className="font-medium tabular-nums text-warning-strong">
                Debe {formatMoneda(a.saldo)}
              </span>
              {a.pagado > 0 && (
                <span className="tabular-nums text-muted-foreground"> de {formatMoneda(a.importe_paciente)}</span>
              )}
            </p>
            {puedeCobrar && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 md:h-8"
                onClick={() => setACobrar(a)}
              >
                <Wallet className="h-3.5 w-3.5" aria-hidden />
                Cobrar
              </Button>
            )}
          </li>
        ))}
      </ul>

      {aCobrar && (
        <PagoDialog
          pacienteId={aCobrar.paciente_id}
          cargoId={aCobrar.cargo_id}
          onClose={() => setACobrar(null)}
        />
      )}
    </section>
  )
}
