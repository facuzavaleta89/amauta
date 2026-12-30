'use client'

import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { diaCorto } from '@/lib/utils/dias-calendario'
import { formatFechaAR } from '@/lib/utils/format-date'
import { anularCargo, anularCobro } from '@/app/(app)/finanzas/actions'
import { BotonAnular, DialogoAnular } from './dialogo-anular'
import { PagoDialog } from './pago-dialog'
import type { AtencionCuenta, PagoDeAtencion } from '@/types'

interface Props {
  pacienteId: string
  /** De la más nueva a la más vieja, como las devuelve `cuenta_paciente`. */
  atenciones: AtencionCuenta[]
  /** Hoy en zona del consultorio. */
  hoy: string
  usuarioId: string
  esMedico: boolean
  /** El médico, o "Registrar cobros" (y "Ver pacientes", que ya tiene quien ve esta página). */
  puedeRegistrar: boolean
}

/** Día de calendario AR de un instante. */
const diaAR = (instante: string) => formatFechaAR(instante, 'yyyy-MM-dd')

/** Tono de advertencia, éxito y neutro para las insignias (DESIGN.md → familias semánticas). */
const INSIGNIA_DEBE = 'border-warning/30 bg-warning/10 text-warning-strong'
const INSIGNIA_PAGADA = 'border-success/20 bg-success/10 text-success-strong'

type Anulacion =
  | { tipo: 'pago'; atencion: AtencionCuenta; pago: PagoDeAtencion }
  | { tipo: 'atencion'; atencion: AtencionCuenta }

/**
 * Las atenciones de la cuenta del paciente, cada una con sus pagos.
 *
 * Acciones que se OFRECEN (solo comodidad; deciden las funciones de la base):
 * · "Cobrar" en cada atención que debe: abre el diálogo de pago.
 * · "Anular" en cada pago vigente (`anular_cobro`).
 * · "Anular atención" en una atención vigente sin pagos vigentes (`anular_cargo`).
 * Anular: el médico, todo; el asistente con "Registrar cobros", solo lo que
 * registró él y ese mismo día.
 *
 * La lista sale de la prop del servidor: cada acción revalida la ruta.
 */
export function CuentaAtenciones({ pacienteId, atenciones, hoy, usuarioId, esMedico, puedeRegistrar }: Props) {
  const [aCobrar, setACobrar] = useState<AtencionCuenta | null>(null)
  const [aAnular, setAAnular] = useState<Anulacion | null>(null)

  const esPropioDeHoy = (quien: string, instante: string) => quien === usuarioId && diaAR(instante) === hoy

  const puedeAnularPago = (p: PagoDeAtencion) =>
    p.estado === 'vigente' && puedeRegistrar && (esMedico || esPropioDeHoy(p.registrado_por, p.registrado_at))

  const puedeAnularAtencion = (a: AtencionCuenta) =>
    a.estado !== 'anulada' &&
    !a.pagos.some((p) => p.estado === 'vigente') &&
    puedeRegistrar &&
    (esMedico || esPropioDeHoy(a.creado_por, a.creado_at))

  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {atenciones.map((a) => {
          const anulada = a.estado === 'anulada'
          const debe = a.estado === 'pendiente' || a.estado === 'parcial'
          const detalle = [
            a.financiador_nombre
              ? a.importe_financiador > 0
                ? `${a.financiador_nombre} · cubre ${formatMoneda(a.importe_financiador)}`
                : a.financiador_nombre
              : null,
            a.nro_comprobante ? `Comprobante ${a.nro_comprobante}` : null,
          ].filter(Boolean)

          return (
            <li key={a.cargo_id} className="space-y-2 px-4 py-3">
              {/* ── Fecha, concepto, lo que le corresponde y el estado ── */}
              <div className="flex items-start justify-between gap-3">
                <div className={cn('min-w-0', anulada && 'opacity-60')}>
                  <p className="text-xs tabular-nums text-muted-foreground">{diaCorto(a.fecha)}</p>
                  <p className={cn('break-words text-sm font-medium text-foreground', anulada && 'line-through')}>
                    {a.concepto}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <p className={cn('text-right', anulada && 'opacity-60')}>
                    <span className="block text-xs text-muted-foreground">Le corresponde</span>
                    <span className={cn('text-sm font-medium tabular-nums', anulada && 'line-through')}>
                      {formatMoneda(a.importe_paciente)}
                    </span>
                  </p>
                  {/* La insignia no se apaga, para que se lea. */}
                  {debe && (
                    <Badge variant="outline" className={cn('tabular-nums', INSIGNIA_DEBE)}>
                      Debe {formatMoneda(a.saldo)}
                    </Badge>
                  )}
                  {a.estado === 'pagada' && (
                    <Badge variant="outline" className={INSIGNIA_PAGADA}>Pagada</Badge>
                  )}
                  {a.estado === 'cubierta' && <Badge variant="secondary">Sin cobro al paciente</Badge>}
                  {anulada && <Badge variant="outline">Anulada</Badge>}
                </div>
              </div>

              {/* ── Texto secundario ──────────────────────────────── */}
              {(detalle.length > 0 || a.notas) && (
                <div className={cn('space-y-0.5 text-xs text-muted-foreground', anulada && 'opacity-60')}>
                  {detalle.length > 0 && <p>{detalle.join(' · ')}</p>}
                  {a.notas && <p className="break-words">{a.notas}</p>}
                </div>
              )}
              {anulada && a.anulado_motivo && (
                <p className="break-words text-xs text-muted-foreground">
                  Motivo de la anulación: {a.anulado_motivo}
                </p>
              )}

              {/* ── Pagos ─────────────────────────────────────────── */}
              {a.pagos.length > 0 && (
                <ul className="space-y-1 rounded-md bg-muted/40 px-3 py-2">
                  {a.pagos.map((p) => {
                    const pagoAnulado = p.estado === 'anulado'
                    return (
                      <li key={p.cobro_id} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <p className={cn('min-w-0 text-xs text-muted-foreground', pagoAnulado && 'line-through opacity-60')}>
                            <span className="tabular-nums">{diaCorto(p.fecha)}</span> · {p.medio_pago}
                          </p>
                          <div className="flex shrink-0 items-center gap-1">
                            <span
                              className={cn(
                                'whitespace-nowrap text-sm tabular-nums text-foreground',
                                pagoAnulado && 'line-through opacity-60'
                              )}
                            >
                              {formatMoneda(p.importe)}
                            </span>
                            {puedeAnularPago(p) && (
                              <BotonAnular onClick={() => setAAnular({ tipo: 'pago', atencion: a, pago: p })} />
                            )}
                          </div>
                        </div>
                        {pagoAnulado && (
                          <p className="break-words text-xs text-muted-foreground">
                            Pago anulado{p.anulado_motivo ? `: ${p.anulado_motivo}` : ''}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}

              {/* ── Acciones de la atención ───────────────────────── */}
              {((debe && puedeRegistrar) || puedeAnularAtencion(a)) && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {puedeAnularAtencion(a) && (
                    <BotonAnular
                      etiqueta="Anular atención"
                      onClick={() => setAAnular({ tipo: 'atencion', atencion: a })}
                    />
                  )}
                  {debe && puedeRegistrar && (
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
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {aCobrar && (
        <PagoDialog pacienteId={pacienteId} cargoId={aCobrar.cargo_id} onClose={() => setACobrar(null)} />
      )}

      {aAnular?.tipo === 'pago' && (
        <DialogoAnularPago
          atencion={aAnular.atencion}
          pago={aAnular.pago}
          pacienteId={pacienteId}
          onClose={() => setAAnular(null)}
        />
      )}
      {aAnular?.tipo === 'atencion' && (
        <DialogoAnular
          titulo="¿Anular esta atención?"
          descripcion={
            <>
              Se anula la atención «{aAnular.atencion.concepto}» del {diaCorto(aAnular.atencion.fecha)}.
              Queda en la cuenta como anulada, con el motivo, y deja de figurar como deuda.{' '}
              <strong>Esta acción no se puede deshacer.</strong>
            </>
          }
          etiquetaAccion="Anular atención"
          mensajeExito="Atención anulada"
          onConfirmar={(motivo) => anularCargo(aAnular.atencion.cargo_id, motivo, pacienteId)}
          onClose={() => setAAnular(null)}
        />
      )}
    </>
  )
}

/**
 * Anular un pago. Dice qué va a pasar con la atención con el mismo criterio que
 * `anular_cobro`: si el pago nació con ella y es su único pago vigente, se anula
 * también la atención; si no, la atención vuelve a figurar como deuda.
 */
function DialogoAnularPago({
  atencion,
  pago,
  pacienteId,
  onClose,
}: {
  atencion: AtencionCuenta
  pago: PagoDeAtencion
  pacienteId: string
  onClose: () => void
}) {
  const anulaAtencion =
    pago.inicial && !atencion.pagos.some((p) => p.cobro_id !== pago.cobro_id && p.estado === 'vigente')
  const de = (
    <>
      <strong>{formatMoneda(pago.importe)}</strong> del {diaCorto(pago.fecha)} por «{atencion.concepto}»
    </>
  )
  return (
    <DialogoAnular
      titulo={anulaAtencion ? '¿Anular este cobro y su atención?' : '¿Anular este pago?'}
      descripcion={
        anulaAtencion ? (
          <>
            Se anula el cobro de {de}, y también la atención. Los dos quedan registrados como
            anulados, con el motivo. <strong>Esta acción no se puede deshacer.</strong>
          </>
        ) : (
          <>
            Se anula solo el pago de {de}. Queda registrado como anulado, con el motivo. La
            atención sigue registrada y <strong>vuelve a figurar como deuda</strong>.{' '}
            <strong>Esta acción no se puede deshacer.</strong>
          </>
        )
      }
      etiquetaAccion={anulaAtencion ? 'Anular cobro' : 'Anular pago'}
      mensajeExito={anulaAtencion ? 'Cobro anulado' : 'Pago anulado'}
      onConfirmar={(motivo) => anularCobro(pago.cobro_id, motivo, pacienteId)}
      onClose={onClose}
    />
  )
}
