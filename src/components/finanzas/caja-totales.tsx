import { formatMoneda } from '@/lib/finanzas/moneda'
import type { CajaDelDia } from '@/types'

const cobros = (n: number) => (n === 1 ? '1 cobro' : `${n} cobros`)

/**
 * Tarjetas de totales: "Total del día" y una por medio de pago con movimientos.
 *
 * ⚠ Los números vienen SUMADOS DE LA BASE (`caja_del_dia`): acá solo se formatean.
 * No se suman importes en JavaScript, tampoco para mostrar un total (nota 55).
 */
export function CajaTotales({ caja }: { caja: CajaDelDia }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      <div className="col-span-2 rounded-xl border border-border bg-card px-4 py-3 md:col-span-1">
        <p className="text-xs font-medium text-muted-foreground">Total del día</p>
        <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{formatMoneda(caja.total)}</p>
        <p className="text-xs text-muted-foreground">{cobros(caja.cantidad)}</p>
      </div>
      {caja.por_medio.map((m) => (
        <div key={m.medio_pago} className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="truncate text-xs font-medium text-muted-foreground">{m.medio_pago}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatMoneda(m.total)}</p>
          <p className="text-xs text-muted-foreground">{cobros(m.cantidad)}</p>
        </div>
      ))}
    </div>
  )
}
