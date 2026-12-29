'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertTriangle, Ban, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { formatFechaAR } from '@/lib/utils/format-date'
import { MOTIVO_MAX, motivoAnulacionSchema } from '@/lib/validations/cobro.schema'
import { anularCobro } from '@/app/(app)/finanzas/actions'
import type { MovimientoCaja } from '@/types'

interface Props {
  movimientos: MovimientoCaja[]
  /** Día de la caja, "YYYY-MM-DD". */
  fecha: string
  /** Hoy en zona del consultorio. */
  hoy: string
  usuarioId: string
  esMedico: boolean
  /** Tiene `registrar_cobros` (el médico, siempre): sin él no se anula nada. */
  puedeRegistrar: boolean
}

/** Día de calendario AR en que se registró un movimiento. */
const diaDeRegistro = (m: MovimientoCaja) => formatFechaAR(m.registrado_at, 'yyyy-MM-dd')

/**
 * Lista de cobros del día: tabla en pantallas medianas para arriba, lista apilada
 * en el celular. La lista sale de la prop del servidor en cada render: anular
 * revalida la ruta y la prop nueva trae el cambio.
 *
 * Anular se OFRECE (solo comodidad; decide `anular_cobro`):
 * · al médico, en todo lo vigente;
 * · al asistente con "Registrar cobros", solo en lo que registró él, hoy.
 */
export function CajaMovimientos({ movimientos, fecha, hoy, usuarioId, esMedico, puedeRegistrar }: Props) {
  const [aAnular, setAAnular] = useState<MovimientoCaja | null>(null)

  const puedeAnular = (m: MovimientoCaja) =>
    m.estado === 'vigente' &&
    puedeRegistrar &&
    (esMedico || (m.registrado_por === usuarioId && diaDeRegistro(m) === hoy))

  return (
    <>
      {/* ── Pantallas medianas y grandes: tabla ───────────────── */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Hora</th>
              <th scope="col" className="px-3 py-2 font-medium">Paciente</th>
              <th scope="col" className="px-3 py-2 font-medium">Concepto</th>
              <th scope="col" className="px-3 py-2 font-medium">Medio</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Importe</th>
              <th scope="col" className="px-3 py-2 font-medium">Registró</th>
              <th scope="col" className="px-3 py-2"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {movimientos.map((m) => {
              const anulado = m.estado === 'anulado'
              return (
                <tr key={m.cobro_id} className="align-top">
                  <td className={cn('px-3 py-2.5 tabular-nums', anulado && 'opacity-60')}>
                    <Hora movimiento={m} fecha={fecha} />
                  </td>
                  <td className={cn('px-3 py-2.5', anulado && 'opacity-60')}>
                    <Paciente movimiento={m} />
                  </td>
                  <td className="px-3 py-2.5">
                    <Concepto movimiento={m} />
                  </td>
                  <td className={cn('px-3 py-2.5', anulado && 'opacity-60')}>{m.medio_pago}</td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums',
                      anulado && 'line-through opacity-60'
                    )}
                  >
                    {formatMoneda(m.importe)}
                  </td>
                  <td className={cn('px-3 py-2.5 text-muted-foreground', anulado && 'opacity-60')}>
                    {m.registrado_por_nombre ?? '—'}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {puedeAnular(m) && <BotonAnular onClick={() => setAAnular(m)} />}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* ── Celular: lista apilada ────────────────────────────── */}
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card md:hidden">
        {movimientos.map((m) => {
          const anulado = m.estado === 'anulado'
          return (
            <li key={m.cobro_id} className="space-y-1.5 px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <div className={cn('min-w-0 text-sm', anulado && 'opacity-60')}>
                  <span className="tabular-nums text-muted-foreground"><Hora movimiento={m} fecha={fecha} /></span>
                  {' · '}
                  <Paciente movimiento={m} />
                </div>
                <span
                  className={cn(
                    'shrink-0 whitespace-nowrap text-sm font-medium tabular-nums',
                    anulado && 'line-through opacity-60'
                  )}
                >
                  {formatMoneda(m.importe)}
                </span>
              </div>
              <Concepto movimiento={m} />
              <div className="flex items-center justify-between gap-3">
                <p className={cn('text-xs text-muted-foreground', anulado && 'opacity-60')}>
                  {m.medio_pago} · {m.registrado_por_nombre ?? '—'}
                </p>
                {puedeAnular(m) && <BotonAnular onClick={() => setAAnular(m)} />}
              </div>
            </li>
          )
        })}
      </ul>

      {aAnular && <DialogoAnular movimiento={aAnular} onClose={() => setAAnular(null)} />}
    </>
  )
}

/** Hora de registro en zona AR. Si se registró otro día que el de la caja, un guion con la fecha real. */
function Hora({ movimiento, fecha }: { movimiento: MovimientoCaja; fecha: string }) {
  if (diaDeRegistro(movimiento) === fecha) {
    return <>{formatFechaAR(movimiento.registrado_at, 'HH:mm')}</>
  }
  const real = `Registrado el ${formatFechaAR(movimiento.registrado_at, "dd/MM/yyyy 'a las' HH:mm")}`
  return (
    <span title={real}>
      <span aria-hidden>—</span>
      <span className="sr-only">{real}</span>
    </span>
  )
}

/** Enlace a la ficha; sin permiso para ver pacientes el nombre llega `null`: un guion. */
function Paciente({ movimiento }: { movimiento: MovimientoCaja }) {
  if (!movimiento.paciente_nombre) return <span className="text-muted-foreground">—</span>
  return (
    <Link href={`/pacientes/${movimiento.paciente_id}`} className="font-medium text-foreground hover:underline">
      {movimiento.paciente_nombre}
    </Link>
  )
}

/** Concepto, y debajo, en texto secundario: financiador, comprobante, nota y la anulación. */
function Concepto({ movimiento: m }: { movimiento: MovimientoCaja }) {
  const anulado = m.estado === 'anulado'
  const detalle = [
    m.financiador_nombre
      ? m.importe_financiador > 0
        ? `${m.financiador_nombre} · cubre ${formatMoneda(m.importe_financiador)}`
        : m.financiador_nombre
      : null,
    m.nro_comprobante ? `Comprobante ${m.nro_comprobante}` : null,
  ].filter(Boolean)

  return (
    <div className="min-w-0 space-y-0.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('text-sm', anulado && 'line-through opacity-60')}>{m.concepto}</span>
        {/* La insignia no se apaga, para que se lea. */}
        {anulado && <Badge variant="outline" className="shrink-0">Anulado</Badge>}
      </div>
      <div className={cn('space-y-0.5 text-xs text-muted-foreground', anulado && 'opacity-60')}>
        {detalle.length > 0 && <p>{detalle.join(' · ')}</p>}
        {m.notas && <p className="break-words">{m.notas}</p>}
      </div>
      {anulado && m.anulado_motivo && (
        <p className="break-words text-xs text-muted-foreground">Motivo de la anulación: {m.anulado_motivo}</p>
      )}
    </div>
  )
}

function BotonAnular({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-10 gap-1.5 text-destructive-strong hover:bg-destructive/10 hover:text-destructive-strong md:h-7"
      onClick={onClick}
    >
      <Ban aria-hidden />
      Anular
    </Button>
  )
}

/** Confirmación con el molde destructivo de la app, y un motivo obligatorio. */
function DialogoAnular({ movimiento, onClose }: { movimiento: MovimientoCaja; onClose: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [tocado, setTocado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [anulando, setAnulando] = useState(false)

  const lectura = motivoAnulacionSchema.safeParse(motivo)
  const errorMotivo = tocado && !lectura.success ? lectura.error.issues[0].message : null

  async function confirmar() {
    setTocado(true)
    if (!lectura.success) return
    setAnulando(true)
    setError(null)
    try {
      const { error: err } = await anularCobro(movimiento.cobro_id, motivo)
      if (err) {
        setError(err)
        return
      }
      toast.success('Cobro anulado')
      onClose()
    } catch {
      setError('No se pudo anular. Revisá la conexión e intentá de nuevo.')
    } finally {
      setAnulando(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={(abierto) => { if (!abierto && !anulando) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive-strong">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            ¿Anular este cobro?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Se anula el cobro de <strong>{formatMoneda(movimiento.importe)}</strong>
            {movimiento.paciente_nombre && <> de <strong>{movimiento.paciente_nombre}</strong></>} por{' '}
            «{movimiento.concepto}». Queda en la caja como anulado, con el motivo, y deja de
            sumar. <strong>Esta acción no se puede deshacer.</strong>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="anular-motivo">Motivo</Label>
          <Textarea
            id="anular-motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            onBlur={() => setTocado(true)}
            maxLength={MOTIVO_MAX}
            rows={2}
            className="resize-none"
            placeholder="Por ejemplo, se cargó dos veces"
            disabled={anulando}
            aria-invalid={!!errorMotivo || undefined}
            aria-describedby={errorMotivo ? 'anular-motivo-error' : undefined}
          />
          {errorMotivo && (
            <p id="anular-motivo-error" className="text-xs text-destructive-strong">{errorMotivo}</p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={anulando} className="h-10">Volver</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              // Sin esto el diálogo se cierra antes de que termine la acción.
              e.preventDefault()
              confirmar()
            }}
            disabled={anulando}
            className="h-10 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {anulando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Anular cobro
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
