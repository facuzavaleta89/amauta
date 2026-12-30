'use client'

import { useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { diaCorto } from '@/lib/utils/dias-calendario'
import { formatFechaAR } from '@/lib/utils/format-date'
import { anularCobro } from '@/app/(app)/finanzas/actions'
import { BotonAnular, DialogoAnular } from './dialogo-anular'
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
  puedeAnular: boolean
}

/** Día de calendario AR en que se registró un movimiento. */
const diaDeRegistro = (m: MovimientoCaja) => formatFechaAR(m.registrado_at, 'yyyy-MM-dd')

/** Los conceptos de las atenciones del pago (hoy, siempre una). */
const conceptos = (m: MovimientoCaja) => m.atenciones.map((a) => a.concepto).join(', ') || '—'

/**
 * Los pagos del día: tabla en pantallas medianas para arriba, lista apilada en el
 * celular. La lista sale de la prop del servidor en cada render: anular revalida
 * la ruta y la prop nueva trae el cambio.
 *
 * Cada movimiento es un PAGO, aplicado a una atención (`atenciones`). Si el pago
 * no nació con la atención (pagó una deuda), debajo del concepto va de qué día
 * es la atención.
 *
 * Anular se OFRECE (solo comodidad; decide `anular_cobro`):
 * · al médico, en todo lo vigente;
 * · al asistente con "Registrar cobros", solo en lo que registró él, hoy.
 */
export function CajaMovimientos({ movimientos, fecha, hoy, usuarioId, esMedico, puedeAnular: puedeAnularBase }: Props) {
  const [aAnular, setAAnular] = useState<MovimientoCaja | null>(null)

  const puedeAnular = (m: MovimientoCaja) =>
    m.estado === 'vigente' &&
    puedeAnularBase &&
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

      {aAnular && (
        <DialogoAnular
          titulo={aAnular.anula_atencion ? '¿Anular este cobro y su atención?' : '¿Anular este pago?'}
          descripcion={<DescripcionAnular movimiento={aAnular} />}
          etiquetaAccion={aAnular.anula_atencion ? 'Anular cobro' : 'Anular pago'}
          mensajeExito={aAnular.anula_atencion ? 'Cobro anulado' : 'Pago anulado'}
          onConfirmar={(motivo) => anularCobro(aAnular.cobro_id, motivo, aAnular.paciente_id)}
          onClose={() => setAAnular(null)}
        />
      )}
    </>
  )
}

/**
 * Qué va a pasar al anular, según `anula_atencion` (lo decide la base):
 * · el pago nació con la atención y es el único: se anulan los dos;
 * · si no: se anula solo el pago, y la atención vuelve a figurar como deuda.
 */
function DescripcionAnular({ movimiento: m }: { movimiento: MovimientoCaja }) {
  const de = (
    <>
      <strong>{formatMoneda(m.importe)}</strong>
      {m.paciente_nombre && <> de <strong>{m.paciente_nombre}</strong></>} por «{conceptos(m)}»
    </>
  )
  return m.anula_atencion ? (
    <>
      Se anula el cobro de {de}, y también la atención. Los dos quedan registrados como
      anulados, con el motivo, y el cobro deja de sumar en la caja.{' '}
      <strong>Esta acción no se puede deshacer.</strong>
    </>
  ) : (
    <>
      Se anula solo el pago de {de}. Queda en la caja como anulado, con el motivo, y deja de
      sumar. La atención sigue registrada y <strong>vuelve a figurar como deuda</strong>.{' '}
      <strong>Esta acción no se puede deshacer.</strong>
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

/**
 * Concepto de cada atención del pago y, debajo, en texto secundario: de qué día
 * es la atención (si el pago saldó una deuda), el financiador, el comprobante, la
 * nota y la anulación.
 */
function Concepto({ movimiento: m }: { movimiento: MovimientoCaja }) {
  const anulado = m.estado === 'anulado'
  return (
    <div className="min-w-0 space-y-1">
      {m.atenciones.length === 0 && <span className="text-sm text-muted-foreground">—</span>}
      {m.atenciones.map((a, i) => {
        const detalle = [
          a.financiador_nombre
            ? a.importe_financiador > 0
              ? `${a.financiador_nombre} · cubre ${formatMoneda(a.importe_financiador)}`
              : a.financiador_nombre
            : null,
          a.nro_comprobante ? `Comprobante ${a.nro_comprobante}` : null,
        ].filter(Boolean)
        return (
          <div key={a.cargo_id} className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('text-sm', anulado && 'line-through opacity-60')}>{a.concepto}</span>
              {/* La insignia no se apaga, para que se lea. */}
              {anulado && i === 0 && <Badge variant="outline" className="shrink-0">Anulado</Badge>}
            </div>
            <div className={cn('space-y-0.5 text-xs text-muted-foreground', anulado && 'opacity-60')}>
              {!a.inicial && <p>Atención del {diaCorto(a.fecha)}</p>}
              {detalle.length > 0 && <p>{detalle.join(' · ')}</p>}
              {a.notas && <p className="break-words">{a.notas}</p>}
            </div>
          </div>
        )
      })}
      {anulado && m.anulado_motivo && (
        <p className="break-words text-xs text-muted-foreground">Motivo de la anulación: {m.anulado_motivo}</p>
      )}
    </div>
  )
}
