import type { ReactNode } from 'react'
import { AlertCircle, Wallet } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { CajaMovimientos } from '@/components/finanzas/caja-movimientos'
import { CajaSinCobrar } from '@/components/finanzas/caja-sin-cobrar'
import { CajaTotales } from '@/components/finanzas/caja-totales'
import { mensajeErrorFinanzas } from '@/lib/finanzas/errores'
import { cajaDelDiaSchema } from '@/lib/validations/caja.schema'
import type { CajaDelDia } from '@/types'

interface SeccionCajaProps {
  /** El día a mostrar, ya validado por la página. */
  fecha: string
  hoy: string
  esHoy: boolean
  usuarioId: string
  esMedico: boolean
  puedeAnular: boolean
  puedeRegistrar: boolean
  /** El mismo botón del encabezado, repetido en el estado vacío; `null` si no puede registrar. */
  botonRegistrar: ReactNode
}

/**
 * Pestaña Caja de `/finanzas`: los pagos de un día, con sus totales sumados en
 * la base, y las atenciones de ese día que quedaron sin cobrar.
 *
 * El marco (encabezado, pestañas, navegación de días) lo dibuja la página; acá
 * va solo el contenido. Los chequeos deciden qué se OFRECE; quien decide qué se
 * ve y qué se puede hacer es la base (`caja_del_dia` y las funciones de
 * escritura de la migración 055).
 */
export async function SeccionCaja({
  fecha,
  hoy,
  esHoy,
  usuarioId,
  esMedico,
  puedeAnular,
  puedeRegistrar,
  botonRegistrar,
}: SeccionCajaProps) {
  const supabase = await createClient()

  // `null` = hoy, que lo resuelve la base: así no hay desfase si el día cambia
  // entre el reloj de este servidor y el de la base.
  const { data, error } = await supabase.rpc('caja_del_dia', { p_fecha: esHoy ? null : fecha })

  let caja: CajaDelDia | null = null
  let errorCaja: string | null = null
  if (error) {
    errorCaja = mensajeErrorFinanzas(error, 'caja')
  } else {
    const parsed = cajaDelDiaSchema.safeParse(data)
    if (parsed.success) {
      caja = parsed.data
    } else {
      console.error('[finanzas] caja_del_dia con forma inesperada:', parsed.error.issues)
      errorCaja = mensajeErrorFinanzas(null, 'caja')
    }
  }

  const hayMovimientos = caja !== null && caja.movimientos.length > 0
  const haySinCobrar = caja !== null && caja.sin_cobrar.length > 0

  if (errorCaja) {
    return (
      <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
        <p className="text-sm text-warning-strong">{errorCaja}</p>
      </div>
    )
  }

  if (!caja) return null

  if (!hayMovimientos && !haySinCobrar) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-4 py-16">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Wallet className="h-7 w-7 text-muted-foreground" aria-hidden />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          {esHoy
            ? 'Todavía no se registraron atenciones ni cobros hoy.'
            : 'No hay atenciones ni cobros registrados ese día.'}
        </p>
        {botonRegistrar && <div className="mt-4">{botonRegistrar}</div>}
      </div>
    )
  }

  return (
    <>
      {hayMovimientos && (
        <>
          <CajaTotales caja={caja} />
          <section className="space-y-3" aria-labelledby="caja-movimientos-titulo">
            <h2 id="caja-movimientos-titulo" className="text-sm font-semibold text-foreground">
              Movimientos
            </h2>
            <CajaMovimientos
              movimientos={caja.movimientos}
              fecha={caja.fecha}
              hoy={hoy}
              usuarioId={usuarioId}
              esMedico={esMedico}
              puedeAnular={puedeAnular}
            />
          </section>
        </>
      )}
      {haySinCobrar && (
        <CajaSinCobrar
          atenciones={caja.sin_cobrar}
          total={caja.sin_cobrar_total}
          puedeCobrar={puedeRegistrar}
        />
      )}
    </>
  )
}
